import os
from urllib.parse import urlsplit

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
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


# ----------------------------------------
# Environment configuration
# ----------------------------------------

load_dotenv()

ENVIRONMENT = os.getenv(
    "ENVIRONMENT",
    "development",
).strip().lower()

if ENVIRONMENT not in {"development", "production"}:
    raise RuntimeError("Invalid ENVIRONMENT configuration")

IS_PRODUCTION = ENVIRONMENT == "production"

FRONTEND_URL = os.getenv(
    "FRONTEND_URL",
    "",
).strip().rstrip("/")


# ----------------------------------------
# Configure allowed frontend origins
# ----------------------------------------

allowed_origins: list[str] = []

if not IS_PRODUCTION:
    allowed_origins.extend([
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ])

if FRONTEND_URL:
    parsed_url = urlsplit(FRONTEND_URL)

    if (
        parsed_url.scheme not in {"http", "https"}
        or not parsed_url.hostname
        or parsed_url.username is not None
        or parsed_url.password is not None
        or parsed_url.path
        or parsed_url.query
        or parsed_url.fragment
        or "*" in FRONTEND_URL
    ):
        raise RuntimeError("Invalid FRONTEND_URL configuration")

    if IS_PRODUCTION and parsed_url.scheme != "https":
        raise RuntimeError(
            "Production frontend must use HTTPS"
        )

    allowed_origins.append(FRONTEND_URL)

if IS_PRODUCTION and not FRONTEND_URL:
    raise RuntimeError(
        "FRONTEND_URL is required in production"
    )


# ----------------------------------------
# Initialize FastAPI application
# ----------------------------------------

app = FastAPI(
    title="AI Resume Analyzer API",
    description="Resume analysis and job matching platform",
    version="1.0.0",
    debug=False,
    docs_url=None if IS_PRODUCTION else "/docs",
    redoc_url=None if IS_PRODUCTION else "/redoc",
    openapi_url=None if IS_PRODUCTION else "/openapi.json",
)


# ----------------------------------------
# Rate limiting
# ----------------------------------------

app.state.limiter = limiter

app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler,
)

app.add_middleware(SlowAPIMiddleware)


# ----------------------------------------
# Security headers
# ----------------------------------------

@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "no-referrer"

    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=()"
    )

    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"

    return response


# ----------------------------------------
# CORS configuration
# ----------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=[
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS",
    ],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "Accept",
    ],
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
# Application health check
# ----------------------------------------

@app.get("/health", tags=["Health"])
async def health_check():
    return {
        "status": "healthy",
    }


# ----------------------------------------
# Database health check
# ----------------------------------------

@app.get("/", tags=["Health"])
async def root():
    try:
        async with engine.connect() as conn:
            result = await conn.execute(
                text("SELECT 1")
            )

            return {
                "message": "AI Resume Analyzer API is running",
                "database": result.scalar(),
            }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Service temporarily unavailable",
        ) from None