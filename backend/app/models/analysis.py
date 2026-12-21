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


class Analysis(Base):
    __tablename__ = "analyses"

    __table_args__ = (
        UniqueConstraint(
            "resume_id",
            "cache_version",
            name="uq_analysis_resume_cache_version",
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

    score: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )

    summary: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    skills_detected: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    missing_sections: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    strengths: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    weaknesses: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    suggestions: Mapped[str | None] = mapped_column(
        Text, nullable=True
    )

    scoring_version: Mapped[str | None] = mapped_column(
        String(32), nullable=True
    )

    cache_version: Mapped[str | None] = mapped_column(
        String(128), nullable=True
    )

    result_json: Mapped[dict | None] = mapped_column(
        JSON, nullable=True
    )