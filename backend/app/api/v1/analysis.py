from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.rate_limiter import limiter
from app.models.resume import Resume
from app.models.analysis import Analysis
from app.services.resume_scoring import calculate_resume_score
from app.services.ai.gemini_client import (
    analyze_resume,
    get_cache_version,
)


router = APIRouter(
    prefix="/analysis",
    tags=["Analysis"],
)


# ----------------------------------------
# Format list for database storage
# ----------------------------------------

def format_list(items: list[str]) -> str:
    return "\n".join(
        f"- {item}" for item in items
    )


# ----------------------------------------
# Standard analysis response
# ----------------------------------------

def analysis_response(
    analysis: Analysis,
    cached: bool = False,
):
    return {
        "message": (
            "Saved analysis retrieved successfully"
            if cached
            else "Resume analyzed successfully"
        ),
        "analysis_id": analysis.id,
        "resume_id": analysis.resume_id,
        "cached": cached,
        "result": analysis.result_json,
    }


# ----------------------------------------
# Create resume analysis
# Rate limit: 5 requests per minute per IP
# ----------------------------------------

@router.post("/{resume_id}")
@limiter.limit("5/minute")
async def create_analysis(
    request: Request,
    resume_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    # Verify resume ownership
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

    if not resume.extracted_text or not resume.extracted_text.strip():
        raise HTTPException(
            status_code=400,
            detail="No extracted text available for this resume",
        )

    # Calculate deterministic resume scores
    scoring = calculate_resume_score(
        resume.extracted_text
    )

    # Generate the current cache version
    cache_version = get_cache_version(
        scoring["scoring_version"]
    )

    # Check for an existing compatible analysis
    cache_query = select(Analysis).where(
        Analysis.resume_id == resume_id,
        Analysis.cache_version == cache_version,
    )

    result = await db.execute(cache_query)
    existing_analysis = result.scalars().first()

    if (
        existing_analysis is not None
        and existing_analysis.result_json is not None
    ):
        response = analysis_response(
            existing_analysis,
            cached=True,
        )

        await db.commit()

        return response

    # Generate AI feedback only when necessary
    try:
        analysis_result = await analyze_resume(
            resume.extracted_text,
            scoring=scoring,
        )

    except Exception as exc:
        await db.rollback()

        raise HTTPException(
            status_code=502,
            detail=(
                "Unable to generate AI feedback. "
                "Please try again later."
            ),
        ) from exc

    # Create or update the analysis record
    analysis = (
        existing_analysis
        if existing_analysis is not None
        else Analysis(resume_id=resume_id)
    )

    analysis.score = analysis_result.overall_score
    analysis.summary = analysis_result.summary

    analysis.skills_detected = format_list(
        analysis_result.skills_detected
    )

    analysis.missing_sections = format_list(
        analysis_result.missing_sections
    )

    analysis.strengths = format_list(
        analysis_result.strengths
    )

    analysis.weaknesses = format_list(
        analysis_result.weaknesses
    )

    analysis.suggestions = format_list(
        analysis_result.suggestions
    )

    analysis.scoring_version = (
        analysis_result.scoring_version
    )

    analysis.cache_version = cache_version

    analysis.result_json = analysis_result.model_dump(
        mode="json"
    )

    db.add(analysis)

    try:
        await db.commit()

    except IntegrityError as exc:
        await db.rollback()

        result = await db.execute(cache_query)
        existing_analysis = result.scalars().first()

        if (
            existing_analysis is not None
            and existing_analysis.result_json is not None
        ):
            return analysis_response(
                existing_analysis,
                cached=True,
            )

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume analysis",
        ) from exc

    except Exception as exc:
        await db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to save resume analysis",
        ) from exc

    await db.refresh(analysis)

    return analysis_response(
        analysis,
        cached=False,
    )


# ----------------------------------------
# Retrieve analysis for a resume
# ----------------------------------------

@router.get("/{resume_id}")
async def get_analysis(
    resume_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Analysis)
        .join(
            Resume,
            Analysis.resume_id == Resume.id,
        )
        .where(
            Resume.id == resume_id,
            Resume.user_id == current_user.id,
        )
        .order_by(Analysis.id.desc())
        .limit(1)
    )

    analysis = result.scalar_one_or_none()

    if analysis is None:
        raise HTTPException(
            status_code=404,
            detail="No analysis found for this resume",
        )

    return {
        "analysis_id": analysis.id,
        "resume_id": analysis.resume_id,
        "score": analysis.score,
        "summary": analysis.summary,
        "skills_detected": analysis.skills_detected,
        "missing_sections": analysis.missing_sections,
        "strengths": analysis.strengths,
        "weaknesses": analysis.weaknesses,
        "suggestions": analysis.suggestions,
        "scoring_version": analysis.scoring_version,
        "result": analysis.result_json,
    }


# ----------------------------------------
# Retrieve analysis history
# ----------------------------------------

@router.get("/")
async def get_analysis_history(
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Analysis, Resume.filename)
        .join(
            Resume,
            Analysis.resume_id == Resume.id,
        )
        .where(
            Resume.user_id == current_user.id
        )
        .order_by(Analysis.id.desc())
    )

    analyses = result.all()

    return [
        {
            "analysis_id": analysis.id,
            "resume_id": analysis.resume_id,
            "filename": filename,
            "score": analysis.score,
            "summary": analysis.summary,
            "skills_detected": analysis.skills_detected,
            "missing_sections": analysis.missing_sections,
            "strengths": analysis.strengths,
            "weaknesses": analysis.weaknesses,
            "suggestions": analysis.suggestions,
            "scoring_version": analysis.scoring_version,
            "result": analysis.result_json,
        }
        for analysis, filename in analyses
    ]


# ----------------------------------------
# Delete analysis
# ----------------------------------------

@router.delete("/{analysis_id}")
async def delete_analysis(
    analysis_id: int,
    current_user=Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Find the analysis and verify ownership
    result = await db.execute(
        select(Analysis)
        .join(
            Resume,
            Analysis.resume_id == Resume.id,
        )
        .where(
            Analysis.id == analysis_id,
            Resume.user_id == current_user.id,
        )
    )

    analysis = result.scalar_one_or_none()

    if analysis is None:
        raise HTTPException(
            status_code=404,
            detail="Analysis not found",
        )

    try:
        await db.delete(analysis)
        await db.commit()

    except Exception as exc:
        await db.rollback()

        raise HTTPException(
            status_code=500,
            detail="Failed to delete analysis",
        ) from exc

    return {
        "message": "Analysis deleted successfully",
        "analysis_id": analysis_id,
    }