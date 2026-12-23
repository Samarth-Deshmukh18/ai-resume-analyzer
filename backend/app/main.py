from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.database import engine

from app.api.v1.auth import router as auth_router
from app.api.v1.resumes import router as resumes_router
from app.api.v1.analysis import router as analysis_router
from app.api.v1.job_match import router as job_match_router
from app.api.v1.users import router as users_router


# ----------------------------------------
# Initialize FastAPI application
# ----------------------------------------

app = FastAPI(
    title="AI Resume Analyzer API",
    description="Resume analysis and job matching platform",
    version="1.0.0",
)


# ----------------------------------------
# CORS configuration
# ----------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------------------
# Register API routers
# ----------------------------------------

app.include_router(
    auth_router,
    prefix="/api/v1/auth",
)

app.include_router(
    resumes_router,
    prefix="/api/v1",
)

app.include_router(
    analysis_router,
    prefix="/api/v1",
)

app.include_router(
    job_match_router,
    prefix="/api/v1",
)

app.include_router(
    users_router,
    prefix="/api/v1",
)


# ----------------------------------------
# API and database health check
# ----------------------------------------

@app.get("/", tags=["Health"])
async def root():
    async with engine.connect() as conn:
        result = await conn.execute(
            text("SELECT 1")
        )

        return {
            "message": "AI Resume Analyzer API is running",
            "database": result.scalar(),
        }