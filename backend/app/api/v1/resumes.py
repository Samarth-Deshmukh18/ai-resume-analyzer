import logging
from hashlib import sha256
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.dependencies import get_current_user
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
ALLOWED_EXTENSIONS = {".pdf", ".docx"}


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
        logger.exception(
            "Failed to clean up resume storage"
        )


# ----------------------------------------
# Upload resume
# ----------------------------------------

@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    filename = Path(
        (file.filename or "").replace("\\", "/")
    ).name

    extension = Path(filename).suffix.lower()

    # Validate file extension
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX files are allowed",
        )

    # Validate filename length
    if len(filename) > 255:
        raise HTTPException(
            status_code=400,
            detail="Filename is too long",
        )

    # Read file with a size limit
    try:
        file_data = await file.read(MAX_FILE_SIZE + 1)

    finally:
        await file.close()

    # Reject empty files
    if not file_data:
        raise HTTPException(
            status_code=400,
            detail="The uploaded file is empty",
        )

    # Validate file size
    if len(file_data) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File size must not exceed 5 MB",
        )

    # Generate a unique file fingerprint
    file_hash = sha256(file_data).hexdigest()

    # Check for an identical resume belonging to this user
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

    # Validate extracted text
    if not extracted_text or not extracted_text.strip():
        raise HTTPException(
            status_code=422,
            detail="No readable text found in the resume",
        )

    extracted_text = extracted_text.strip()

    # Generate a unique private storage path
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

        # Handle simultaneous duplicate uploads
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

        logger.exception(
            "Failed to commit resume information"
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

    # Verify resume ownership and lock the record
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
        # Delete associated job match records
        await db.execute(
            delete(JobMatch).where(
                JobMatch.resume_id == resume_id
            )
        )

        # Delete associated analysis records
        await db.execute(
            delete(Analysis).where(
                Analysis.resume_id == resume_id
            )
        )

        # Delete the resume database record
        await db.delete(resume)

        # Validate database operations
        await db.flush()

        # Delete the original file from Supabase Storage
        try:
            await run_in_threadpool(
                supabase.storage.from_("resumes").remove,
                [storage_path],
            )

        except Exception as exc:
            logger.exception(
                "Failed to delete resume from storage"
            )

            raise HTTPException(
                status_code=502,
                detail="Failed to delete resume from storage",
            ) from exc

        # Commit database changes
        await db.commit()

    except HTTPException:
        await db.rollback()
        raise

    except Exception as exc:
        await db.rollback()

        logger.exception(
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