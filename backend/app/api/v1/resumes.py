import logging
from hashlib import sha256
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.resume import Resume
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


def upload_response(resume: Resume, duplicate: bool = False):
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


async def remove_storage_file(storage_path: str):
    try:
        await run_in_threadpool(
            supabase.storage.from_("resumes").remove,
            [storage_path],
        )
    except Exception:
        logger.exception("Failed to clean up resume storage")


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

    # Generate a unique fingerprint for the file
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

        logger.exception("Failed to commit resume information")

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume information",
        ) from exc

    await db.refresh(resume)

    return upload_response(resume)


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