from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.core.config import settings


class ResumeAnalysis(BaseModel):
    overall_score: int = Field(description="Overall score (0-100)")

    skills_score: int = Field(description="Skills section score (0-100)")
    projects_score: int = Field(description="Projects section score (0-100)")
    experience_score: int = Field(description="Experience section score (0-100)")
    education_score: int = Field(description="Education section score (0-100)")

    summary: str
    strengths: list[str]
    weaknesses: list[str]
    skills_detected: list[str]
    missing_sections: list[str]
    suggestions: list[str]


client = genai.Client(api_key=settings.gemini_api_key)


async def analyze_resume(resume_text: str) -> ResumeAnalysis:
    prompt = f"""
You are an expert ATS Resume Analyzer.

Analyze this resume and return ONLY valid JSON.

Give:
- overall_score
- skills_score
- projects_score
- experience_score
- education_score
- summary
- strengths
- weaknesses
- skills_detected
- missing_sections
- suggestions

Each score must be between 0 and 100.

RESUME:
{resume_text}
"""

    response = client.models.generate_content(
        model="gemini-3.5-flash-lite",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=ResumeAnalysis,
        ),
    )

    return ResumeAnalysis.model_validate_json(response.text)