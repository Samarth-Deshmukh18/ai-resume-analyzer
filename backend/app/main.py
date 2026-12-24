from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.core.database import engine
from app.core.rate_limiter import limiter

from app.api.v1.auth import router as auth_router
from app.api.v1.resumes import router as resumes_router
from app.api.v1.analysis import router as analysis_router
from app.api.v1.job_match import router as job_match_router
from app.api.v1.users import router as users_router


app = FastAPI(
    title="AI Resume Analyzer API",
    description="Resume analysis and job matching platform",
    version="1.0.0",
)

app.state.limiter = limiter

app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler,
)

app.add_middleware(SlowAPIMiddleware)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(auth_router, prefix="/api/v1/auth")
app.include_router(resumes_router, prefix="/api/v1")
app.include_router(analysis_router, prefix="/api/v1")
app.include_router(job_match_router, prefix="/api/v1")
app.include_router(users_router, prefix="/api/v1")


@app.get("/", tags=["Health"])
async def root():
    async with engine.connect() as conn:
        result = await conn.execute(text("SELECT 1"))

        return {
            "message": "AI Resume Analyzer API is running",
            "database": result.scalar(),
        }