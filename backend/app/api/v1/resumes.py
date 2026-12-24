import logging
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from uuid import uuid4
from zipfile import ZipFile, BadZipFile

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Request,
    UploadFile,
)
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.rate_limiter import limiter
from app.models.resume import Resume
from app.models.analysis import Analysis
from app.models.job_match import JobMatch
from app.services.storage import supabase
from app.services.parsing.pdf_parser import extract_text_from_pdf
from app.services.parsing.docx_parser import extract_text_from_docx


router = APIRouter(
    prefix="/resumes",
    tags=["Resumes"],
)

logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 5 * 1024 * 1024
MAX_UNCOMPRESSED_SIZE = 30 * 1024 * 1024
MAX_ARCHIVE_ENTRIES = 1000
MAX_EXTRACTED_TEXT = 100_000

ALLOWED_EXTENSIONS = {".pdf", ".docx"}


# ----------------------------------------
# Validate actual file contents
# ----------------------------------------

def validate_file_content(
    file_data: bytes,
    extension: str,
):
    if extension == ".pdf":
        if not file_data.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid PDF file",
            )

    elif extension == ".docx":
        try:
            with ZipFile(BytesIO(file_data)) as archive:
                entries = archive.infolist()

                if len(entries) > MAX_ARCHIVE_ENTRIES:
                    raise HTTPException(
                        status_code=400,
                        detail="DOCX archive contains too many entries",
                    )

                total_size = sum(
                    entry.file_size for entry in entries
                )

                if total_size > MAX_UNCOMPRESSED_SIZE:
                    raise HTTPException(
                        status_code=400,
                        detail="DOCX archive exceeds the allowed expanded size",
                    )

                names = set(archive.namelist())

                if (
                    "[Content_Types].xml" not in names
                    or "word/document.xml" not in names
                ):
                    raise HTTPException(
                        status_code=400,
                        detail="Invalid DOCX document",
                    )

                for entry in entries:
                    normalized_name = entry.filename.replace(
                        "\\", "/"
                    )

                    if (
                        normalized_name.startswith("/")
                        or ".." in normalized_name.split("/")
                        or entry.flag_bits & 1
                    ):
                        raise HTTPException(
                            status_code=400,
                            detail="Unsafe DOCX archive",
                        )

                    if normalized_name.lower().endswith(
                        "vbaproject.bin"
                    ):
                        raise HTTPException(
                            status_code=400,
                            detail="Macro-enabled documents are not allowed",
                        )

        except (BadZipFile, OSError) as exc:
            raise HTTPException(
                status_code=400,
                detail="Invalid DOCX file",
            ) from exc


# ----------------------------------------
# Upload response helper
# ----------------------------------------

def upload_response(
    resume: Resume,
    duplicate: bool = False,
):
    return {
        "message": (
            "Existing resume retrieved successfully"
            if duplicate
            else "Resume uploaded successfully"
        ),
        "resume_id": resume.id,
        "filename": resume.filename,
        "text": resume.extracted_text,
        "duplicate": duplicate,
    }


# ----------------------------------------
# Storage cleanup helper
# ----------------------------------------

async def remove_storage_file(storage_path: str):
    try:
        await run_in_threadpool(
            supabase.storage.from_("resumes").remove,
            [storage_path],
        )

    except Exception:
        logger.warning(
            "Failed to clean up resume storage"
        )


# ----------------------------------------
# Upload resume
# ----------------------------------------

@router.post("/upload")
@limiter.limit("10/minute")
async def upload_resume(
    request: Request,
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    filename = Path(
        (file.filename or "").replace("\\", "/")
    ).name

    extension = Path(filename).suffix.lower()

    try:
        if extension not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail="Only PDF and DOCX files are allowed",
            )

        if len(filename) > 255:
            raise HTTPException(
                status_code=400,
                detail="Filename is too long",
            )

        if any(ord(char) < 32 for char in filename):
            raise HTTPException(
                status_code=400,
                detail="Invalid filename",
            )

        file_data = await file.read(MAX_FILE_SIZE + 1)

    finally:
        await file.close()

    if not file_data:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty",
        )

    if len(file_data) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size must not exceed 5 MB",
        )

    # Validate actual file contents
    await run_in_threadpool(
        validate_file_content,
        file_data,
        extension,
    )

    # Generate file fingerprint
    file_hash = sha256(file_data).hexdigest()

    # Check for duplicate resume belonging to user
    duplicate_query = select(Resume).where(
        Resume.user_id == user_id,
        Resume.file_hash == file_hash,
    )

    result = await db.execute(duplicate_query)
    existing_resume = result.scalars().first()

    if existing_resume is not None:
        return upload_response(
            existing_resume,
            duplicate=True,
        )

    # Release database connection before parsing
    await db.rollback()

    # Extract resume text
    try:
        if extension == ".pdf":
            extracted_text = await run_in_threadpool(
                extract_text_from_pdf,
                file_data,
            )

        else:
            extracted_text = await run_in_threadpool(
                extract_text_from_docx,
                file_data,
            )

    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail="Unable to read the resume file",
        ) from exc

    if not extracted_text or not extracted_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text found in the resume",
        )

    extracted_text = extracted_text.strip()

    if len(extracted_text) > MAX_EXTRACTED_TEXT:
        raise HTTPException(
            status_code=422,
            detail="Resume contains too much text",
        )

    # Generate unique private storage path
    storage_path = f"{user_id}/{uuid4().hex}{extension}"

    content_type = (
        "application/pdf"
        if extension == ".pdf"
        else (
            "application/vnd.openxmlformats-officedocument"
            ".wordprocessingml.document"
        )
    )

    # Upload original resume to Supabase Storage
    try:
        await run_in_threadpool(
            supabase.storage.from_("resumes").upload,
            storage_path,
            file_data,
            {
                "content-type": content_type,
                "upsert": False,
            },
        )

    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Failed to upload resume to storage",
        ) from exc

    # Save resume information in PostgreSQL
    resume = Resume(
        user_id=user_id,
        filename=filename,
        file_path=storage_path,
        file_hash=file_hash,
        extracted_text=extracted_text,
    )

    db.add(resume)

    try:
        await db.commit()

    except IntegrityError as exc:
        await db.rollback()

        await remove_storage_file(storage_path)

        result = await db.execute(duplicate_query)
        existing_resume = result.scalars().first()

        if existing_resume is not None:
            return upload_response(
                existing_resume,
                duplicate=True,
            )

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume information",
        ) from exc

    except Exception as exc:
        await db.rollback()

        logger.warning(
            "Failed to commit resume information; "
            "storage reconciliation may be required"
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume information",
        ) from exc

    await db.refresh(resume)

    return upload_response(resume)


# ----------------------------------------
# Retrieve all resumes belonging to user
# ----------------------------------------

@router.get("/")
async def get_resumes(
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Resume)
        .where(Resume.user_id == current_user.id)
        .order_by(Resume.id.desc())
    )

    resumes = result.scalars().all()

    return [
        {
            "id": resume.id,
            "filename": resume.filename,
            "file_path": resume.file_path,
            "extracted_text": resume.extracted_text,
        }
        for resume in resumes
    ]


# ----------------------------------------
# Delete resume and associated records
# ----------------------------------------

@router.delete("/{resume_id}")
async def delete_resume(
    resume_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    result = await db.execute(
        select(Resume)
        .where(
            Resume.id == resume_id,
            Resume.user_id == user_id,
        )
        .with_for_update()
    )

    resume = result.scalar_one_or_none()

    if resume is None:
        raise HTTPException(
            status_code=404,
            detail="Resume not found",
        )

    storage_path = resume.file_path

    # Verify storage path ownership
    if (
        not storage_path
        or not storage_path.startswith(f"{user_id}/")
        or ".." in storage_path.split("/")
    ):
        raise HTTPException(
            status_code=403,
            detail="Invalid resume storage path",
        )

    try:
        await db.execute(
            delete(JobMatch).where(
                JobMatch.resume_id == resume_id
            )
        )

        await db.execute(
            delete(Analysis).where(
                Analysis.resume_id == resume_id
            )
        )

        await db.delete(resume)

        await db.flush()

        try:
            await run_in_threadpool(
                supabase.storage.from_("resumes").remove,
                [storage_path],
            )

        except Exception as exc:
            logger.warning(
                "Failed to delete resume from storage"
            )

            raise HTTPException(
                status_code=502,
                detail="Failed to delete resume from storage",
            ) from exc

        await db.commit()

    except HTTPException:
        await db.rollback()
        raise

    except Exception as exc:
        await db.rollback()

        logger.warning(
            "Failed to delete resume"
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to delete resume",
        ) from exc

    return {
        "message": "Resume deleted successfully",
        "resume_id": resume_id,
    }