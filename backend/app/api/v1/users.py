from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.security import hash_password, verify_password

from app.models.user import User
from app.models.resume import Resume
from app.models.analysis import Analysis
from app.models.job_match import JobMatch


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)


# ----------------------------------------
# Profile response schema
# ----------------------------------------

class ProfileResponse(BaseModel):
    id: int
    full_name: str | None
    email: EmailStr
    created_at: datetime | None
    total_resumes: int
    total_analyses: int
    total_job_matches: int


# ----------------------------------------
# Profile update schema
# ----------------------------------------

class ProfileUpdate(BaseModel):
    full_name: str = Field(
        min_length=1,
        max_length=100,
    )

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, value: str) -> str:
        name = " ".join(value.split())

        if not name:
            raise ValueError(
                "Full name cannot be empty"
            )

        return name


# ----------------------------------------
# Password change schema
# ----------------------------------------

class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1)

    new_password: str = Field(min_length=8)

    @field_validator("current_password")
    @classmethod
    def validate_current_password(
        cls,
        value: str,
    ) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError(
                "Current password exceeds the allowed length"
            )

        return value

    @field_validator("new_password")
    @classmethod
    def validate_new_password(
        cls,
        value: str,
    ) -> str:
        if not value.strip():
            raise ValueError(
                "Password cannot contain only spaces"
            )

        if len(value.encode("utf-8")) > 72:
            raise ValueError(
                "Password must not exceed 72 bytes"
            )

        return value


# ----------------------------------------
# Retrieve profile and account statistics
# ----------------------------------------

@router.get("/me", response_model=ProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    # Count uploaded resumes

    resume_count = (
        select(func.count(Resume.id))
        .where(Resume.user_id == user_id)
        .scalar_subquery()
    )

    # Count resume analyses

    analysis_count = (
        select(func.count(Analysis.id))
        .select_from(Analysis)
        .join(
            Resume,
            Analysis.resume_id == Resume.id,
        )
        .where(Resume.user_id == user_id)
        .scalar_subquery()
    )

    # Count job matches

    job_match_count = (
        select(func.count(JobMatch.id))
        .select_from(JobMatch)
        .join(
            Resume,
            JobMatch.resume_id == Resume.id,
        )
        .where(Resume.user_id == user_id)
        .scalar_subquery()
    )

    # Retrieve all statistics in one database query

    result = await db.execute(
        select(
            resume_count.label("total_resumes"),
            analysis_count.label("total_analyses"),
            job_match_count.label("total_job_matches"),
        )
    )

    statistics = result.one()

    return ProfileResponse(
        id=current_user.id,
        full_name=current_user.full_name,
        email=current_user.email,
        created_at=current_user.created_at,
        total_resumes=statistics.total_resumes,
        total_analyses=statistics.total_analyses,
        total_job_matches=statistics.total_job_matches,
    )


# ----------------------------------------
# Update authenticated user's full name
# ----------------------------------------

@router.patch("/me")
async def update_profile(
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.full_name = data.full_name

    db.add(current_user)

    try:
        await db.commit()

    except Exception as exc:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update profile",
        ) from exc

    await db.refresh(current_user)

    return {
        "message": "Profile updated successfully",
        "full_name": current_user.full_name,
        "email": current_user.email,
    }


# ----------------------------------------
# Change authenticated user's password
# ----------------------------------------

@router.put("/change-password")
async def change_password(
    data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Verify existing password

    password_valid = await run_in_threadpool(
        verify_password,
        data.current_password,
        current_user.hashed_password,
    )

    if not password_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    # Prevent reuse of the current password

    same_password = await run_in_threadpool(
        verify_password,
        data.new_password,
        current_user.hashed_password,
    )

    if same_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "New password must be different "
                "from your current password"
            ),
        )

    # Hash the new password

    new_hashed_password = await run_in_threadpool(
        hash_password,
        data.new_password,
    )

    current_user.hashed_password = new_hashed_password

    db.add(current_user)

    # Save the new password

    try:
        await db.commit()

    except Exception as exc:
        await db.rollback()

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to change password",
        ) from exc

    return {
        "message": "Password changed successfully",
    }