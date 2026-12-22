from sqlalchemy import (
    ForeignKey,
    Integer,
    String,
    Text,
    JSON,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class JobMatch(Base):
    __tablename__ = "job_matches"

    __table_args__ = (
        UniqueConstraint(
            "resume_id",
            "job_description_hash",
            "cache_version",
            name="uq_job_match_resume_hash_cache",
        ),
    )

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True,
    )

    resume_id: Mapped[int] = mapped_column(
        ForeignKey("resumes.id"),
        nullable=False,
    )

    job_description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    job_description_hash: Mapped[str | None] = mapped_column(
        String(64),
        nullable=True,
    )

    match_score: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
    )

    matching_skills: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    missing_skills: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    experience_alignment: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    suggestions: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )

    scoring_version: Mapped[str | None] = mapped_column(
        String(32),
        nullable=True,
    )

    cache_version: Mapped[str | None] = mapped_column(
        String(128),
        nullable=True,
    )

    result_json: Mapped[dict | None] = mapped_column(
        JSON,
        nullable=True,
    )