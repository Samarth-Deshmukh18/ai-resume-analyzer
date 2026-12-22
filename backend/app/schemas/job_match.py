from pydantic import BaseModel, Field, field_validator


class JobDescriptionRequest(BaseModel):
    job_description: str = Field(
        min_length=50,
        max_length=15000,
        description="Job description to compare against the resume.",
    )

    @field_validator("job_description", mode="before")
    @classmethod
    def validate_job_description(cls, value):
        if not isinstance(value, str):
            raise ValueError(
                "Job description must be text."
            )

        value = value.strip()

        if not value:
            raise ValueError(
                "Job description cannot be empty."
            )

        return value