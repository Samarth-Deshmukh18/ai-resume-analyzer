import logging
from datetime import datetime
from typing import Literal

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    Request,
    status,
)
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.rate_limiter import limiter
from app.core.security import hash_password, verify_password

from app.models.user import User
from app.models.resume import Resume
from app.models.analysis import Analysis
from app.models.job_match import JobMatch

from app.services.storage import supabase


router = APIRouter(
    prefix="/users",
    tags=["Users"],
)

logger = logging.getLogger(__name__)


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
# Current password validation
# ----------------------------------------

class PasswordVerification(BaseModel):
    current_password: str = Field(
        min_length=1,
        max_length=72,
    )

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


# ----------------------------------------
# Password change schema
# ----------------------------------------

class PasswordChange(PasswordVerification):
    new_password: str = Field(
        min_length=8,
        max_length=72,
    )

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
# Account deletion schema
# ----------------------------------------

class AccountDeletion(PasswordVerification):
    confirmation: Literal["DELETE"]


# ----------------------------------------
# Verify password and lock account
# ----------------------------------------

async def verify_and_lock_user(
    db: AsyncSession,
    current_user: User,
    password: str,
) -> User:
    user_id = current_user.id
    original_hash = current_user.hashed_password

    password_valid = await run_in_threadpool(
        verify_password,
        password,
        original_hash,
    )

    if not password_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    result = await db.execute(
        select(User)
        .where(User.id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )

    user = result.scalar_one_or_none()

    if user is None or user.hashed_password != original_hash:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user


# ----------------------------------------
# Validate private storage paths
# ----------------------------------------

def validate_storage_path(
    storage_path: str,
    user_id: int,
) -> None:
    if (
        not storage_path
        or not storage_path.startswith(f"{user_id}/")
        or "\\" in storage_path
        or "%" in storage_path
        or any(
            part in ("", ".", "..")
            for part in storage_path.split("/")
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid resume storage path",
        )


# ----------------------------------------
# Retrieve profile and account statistics
# ----------------------------------------

@router.get("/me", response_model=ProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user_id = current_user.id

    resume_count = (
        select(func.count(Resume.id))
        .where(Resume.user_id == user_id)
        .scalar_subquery()
    )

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
# Update profile information
# ----------------------------------------

@router.patch("/me")
@limiter.limit("10/minute")
async def update_profile(
    request: Request,
    data: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current_user.full_name = data.full_name

    try:
        await db.commit()

    except Exception:
        await db.rollback()

        logger.warning(
            "Failed to update user profile"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to update profile",
        ) from None

    return {
        "message": "Profile updated successfully",
        "full_name": current_user.full_name,
        "email": current_user.email,
    }


# ----------------------------------------
# Change account password
# ----------------------------------------

@router.put("/change-password")
@limiter.limit("5/minute")
async def change_password(
    request: Request,
    data: PasswordChange,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        user = await verify_and_lock_user(
            db,
            current_user,
            data.current_password,
        )

        same_password = await run_in_threadpool(
            verify_password,
            data.new_password,
            user.hashed_password,
        )

        if same_password:
            raise HTTPException(
                status_code=400,
                detail=(
                    "New password must be different "
                    "from your current password"
                ),
            )

        user.hashed_password = await run_in_threadpool(
            hash_password,
            data.new_password,
        )

        await db.commit()

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()

        logger.warning(
            "Failed to change account password"
        )

        raise HTTPException(
            status_code=500,
            detail="Unable to change password",
        ) from None

    return {
        "message": "Password changed successfully",
    }


# ----------------------------------------
# Permanently delete authenticated account
# ----------------------------------------

@router.delete("/me")
@limiter.limit("3/minute")
async def delete_account(
    request: Request,
    data: AccountDeletion,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    storage_paths: list[str] = []
    storage_attempted = False

    try:
        # Verify password and lock account
        user = await verify_and_lock_user(
            db,
            current_user,
            data.current_password,
        )

        user_id = user.id

        # Retrieve and lock owned resumes
        result = await db.execute(
            select(Resume)
            .where(Resume.user_id == user_id)
            .order_by(Resume.id)
            .with_for_update()
        )

        resumes = result.scalars().all()

        resume_ids = []

        # Validate all storage paths before deletion
        for resume in resumes:
            validate_storage_path(
                resume.file_path,
                user_id,
            )

            resume_ids.append(resume.id)
            storage_paths.append(resume.file_path)

        if resume_ids:
            # Delete associated job matches
            await db.execute(
                delete(JobMatch).where(
                    JobMatch.resume_id.in_(resume_ids)
                )
            )

            # Delete associated analyses
            await db.execute(
                delete(Analysis).where(
                    Analysis.resume_id.in_(resume_ids)
                )
            )

            # Delete owned resume records
            await db.execute(
                delete(Resume).where(
                    Resume.user_id == user_id
                )
            )

        # Delete user record
        await db.delete(user)

        # Check database constraints
        await db.flush()

        # Remove original files from private storage
        if storage_paths:
            storage_attempted = True

            try:
                removed_files = await run_in_threadpool(
                    supabase.storage.from_("resumes").remove,
                    storage_paths,
                )

                removed_paths = {
                    item["name"]
                    for item in removed_files
                    if isinstance(item, dict)
                    and isinstance(item.get("name"), str)
                }

                if not set(storage_paths).issubset(
                    removed_paths
                ):
                    raise RuntimeError(
                        "Incomplete storage deletion"
                    )

            except Exception:
                logger.warning(
                    "Account storage cleanup incomplete "
                    "for user ID %s",
                    user_id,
                )

                raise HTTPException(
                    status_code=502,
                    detail=(
                        "Unable to confirm removal of all "
                        "resume files. Please contact support."
                    ),
                ) from None

        # Commit database deletion
        await db.commit()

    except HTTPException:
        await db.rollback()
        raise

    except Exception:
        await db.rollback()

        if storage_attempted:
            logger.error(
                "Account deletion requires storage "
                "reconciliation for user ID %s",
                user_id,
            )
        else:
            logger.warning(
                "Failed to delete account"
            )

        raise HTTPException(
            status_code=500,
            detail="Unable to delete account",
        ) from None

    return {
        "message": "Account deleted successfully",
    }