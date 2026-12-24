import asyncio
import logging
from hashlib import sha256

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.rate_limiter import limiter
from app.models.resume import Resume
from app.models.job_match import JobMatch
from app.schemas.job_match import JobDescriptionRequest

from app.services.job_match_scoring import (
    calculate_job_match_score,
)

from app.services.ai.job_match_client import (
    analyze_job_match,
    get_job_match_cache_version,
)


router = APIRouter(
    prefix="/job-match",
    tags=["Job Match"],
)

logger = logging.getLogger(__name__)


# ----------------------------------------
# Format lists for database storage
# ----------------------------------------

def format_list(items: list[str]) -> str:
    return "\n".join(
        f"- {item}" for item in items
    )


# ----------------------------------------
# Generate job description fingerprint
# ----------------------------------------

def generate_job_description_hash(
    job_description: str,
) -> str:

    normalized_description = " ".join(
        job_description.strip().split()
    )

    return sha256(
        normalized_description.encode("utf-8")
    ).hexdigest()


# ----------------------------------------
# Format job match response
# ----------------------------------------

def job_match_response(
    job_match: JobMatch,
    cached: bool = False,
):
    return {
        "message": (
            "Saved job match retrieved successfully"
            if cached
            else "Job description matched successfully"
        ),
        "job_match_id": job_match.id,
        "resume_id": job_match.resume_id,
        "cached": cached,
        "result": job_match.result_json,
    }


# ----------------------------------------
# Format saved history records
# ----------------------------------------

def history_response(
    job_match: JobMatch,
    filename: str,
):
    return {
        "job_match_id": job_match.id,
        "resume_id": job_match.resume_id,
        "filename": filename,
        "job_description": job_match.job_description,
        "match_score": job_match.match_score,
        "matching_skills": job_match.matching_skills,
        "missing_skills": job_match.missing_skills,
        "experience_alignment": job_match.experience_alignment,
        "suggestions": job_match.suggestions,
        "scoring_version": job_match.scoring_version,
        "result": job_match.result_json,
    }


# ----------------------------------------
# Create job match
# Rate limit: 5 requests per minute per IP
# ----------------------------------------

@router.post("/{resume_id}")
@limiter.limit("5/minute")
async def create_job_match(
    request: Request,
    resume_id: int,
    data: JobDescriptionRequest,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    # Verify resume ownership

    resume_query = select(Resume).where(
        Resume.id == resume_id,
        Resume.user_id == user_id,
    )

    result = await db.execute(resume_query)

    resume = result.scalar_one_or_none()

    if resume is None:
        raise HTTPException(
            status_code=404,
            detail="Resume not found",
        )

    # Validate extracted resume text

    if (
        not resume.extracted_text
        or not resume.extracted_text.strip()
    ):
        raise HTTPException(
            status_code=400,
            detail="No readable text available for this resume",
        )

    resume_text = resume.extracted_text
    job_description = data.job_description.strip()

    # Generate job description fingerprint

    job_description_hash = generate_job_description_hash(
        job_description
    )

    # Calculate deterministic match score

    try:
        scoring = calculate_job_match_score(
            resume_text=resume_text,
            job_description=job_description,
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc

    # Generate cache version

    cache_version = get_job_match_cache_version(
        scoring["scoring_version"]
    )

    # Check for an existing compatible job match

    cache_query = (
        select(JobMatch)
        .join(
            Resume,
            JobMatch.resume_id == Resume.id,
        )
        .where(
            Resume.user_id == user_id,
            JobMatch.resume_id == resume_id,
            JobMatch.job_description_hash == job_description_hash,
            JobMatch.cache_version == cache_version,
        )
    )

    result = await db.execute(cache_query)

    existing_match = result.scalar_one_or_none()

    if (
        existing_match is not None
        and existing_match.result_json is not None
    ):
        return job_match_response(
            existing_match,
            cached=True,
        )

    # Release database connection before the AI request

    await db.rollback()

    # Generate qualitative feedback using Gemini

    try:
        match_result = await analyze_job_match(
            resume_text=resume_text,
            job_description=job_description,
            scoring=scoring,
        )

    except asyncio.TimeoutError as exc:
        raise HTTPException(
            status_code=504,
            detail=(
                "Job matching request timed out. "
                "Please try again."
            ),
        ) from exc

    except Exception as exc:
        logger.warning(
            "Failed to generate job matching feedback"
        )

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to generate job matching feedback. "
                "Please try again later."
            ),
        ) from exc

    # Recheck resume ownership after AI processing

    result = await db.execute(
        resume_query.with_for_update()
    )

    resume = result.scalar_one_or_none()

    if resume is None:
        raise HTTPException(
            status_code=404,
            detail="Resume no longer exists",
        )

    # Recheck cache for simultaneous requests

    result = await db.execute(cache_query)

    existing_match = result.scalar_one_or_none()

    if (
        existing_match is not None
        and existing_match.result_json is not None
    ):
        response = job_match_response(
            existing_match,
            cached=True,
        )

        await db.commit()

        return response

    # Create or update the job match record

    job_match = (
        existing_match
        if existing_match is not None
        else JobMatch(resume_id=resume_id)
    )

    job_match.job_description = job_description

    job_match.job_description_hash = (
        job_description_hash
    )

    job_match.match_score = match_result.match_score

    job_match.matching_skills = format_list(
        match_result.matching_skills
    )

    job_match.missing_skills = format_list(
        match_result.missing_skills
    )

    job_match.experience_alignment = (
        match_result.experience_alignment
    )

    job_match.suggestions = format_list(
        match_result.suggestions
    )

    job_match.scoring_version = (
        match_result.scoring_version
    )

    job_match.cache_version = cache_version

    job_match.result_json = match_result.model_dump(
        mode="json"
    )

    db.add(job_match)

    # Save job match to PostgreSQL

    try:
        await db.commit()

    except IntegrityError as exc:
        await db.rollback()

        result = await db.execute(cache_query)

        existing_match = result.scalar_one_or_none()

        if (
            existing_match is not None
            and existing_match.result_json is not None
        ):
            return job_match_response(
                existing_match,
                cached=True,
            )

        raise HTTPException(
            status_code=500,
            detail="Failed to save job match",
        ) from exc

    except Exception as exc:
        await db.rollback()

        logger.warning(
            "Failed to save job match"
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to save job match",
        ) from exc

    await db.refresh(job_match)

    return job_match_response(
        job_match,
        cached=False,
    )


# ----------------------------------------
# Retrieve complete job match history
# ----------------------------------------

@router.get("/")
async def get_job_match_history(
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JobMatch, Resume.filename)
        .join(
            Resume,
            JobMatch.resume_id == Resume.id,
        )
        .where(
            Resume.user_id == current_user.id
        )
        .order_by(JobMatch.id.desc())
    )

    matches = result.all()

    return [
        history_response(
            job_match,
            filename,
        )
        for job_match, filename in matches
    ]


# ----------------------------------------
# Retrieve an individual job match
# ----------------------------------------

@router.get("/{job_match_id}")
async def get_job_match(
    job_match_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JobMatch, Resume.filename)
        .join(
            Resume,
            JobMatch.resume_id == Resume.id,
        )
        .where(
            JobMatch.id == job_match_id,
            Resume.user_id == current_user.id,
        )
    )

    record = result.first()

    if record is None:
        raise HTTPException(
            status_code=404,
            detail="Job match not found",
        )

    job_match, filename = record

    return history_response(
        job_match,
        filename,
    )


# ----------------------------------------
# Delete an individual job match
# ----------------------------------------

@router.delete("/{job_match_id}")
async def delete_job_match(
    job_match_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(JobMatch)
        .join(
            Resume,
            JobMatch.resume_id == Resume.id,
        )
        .where(
            JobMatch.id == job_match_id,
            Resume.user_id == current_user.id,
        )
    )

    job_match = result.scalar_one_or_none()

    if job_match is None:
        raise HTTPException(
            status_code=404,
            detail="Job match not found",
        )

    try:
        await db.delete(job_match)
        await db.commit()

    except Exception as exc:
        await db.rollback()

        logger.warning(
            "Failed to delete job match"
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to delete job match",
        ) from exc

    return {
        "message": "Job match deleted successfully",
        "job_match_id": job_match_id,
    }