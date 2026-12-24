import hashlib
import hmac
from datetime import datetime, timedelta, timezone
from uuid import uuid4

import bcrypt
import jwt

from app.core.config import settings


TOKEN_ISSUER = "ai-resume-analyzer"
TOKEN_AUDIENCE = "ai-resume-analyzer-api"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(
        password.encode("utf-8"),
        bcrypt.gensalt(),
    ).decode("utf-8")


def verify_password(password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False


def get_password_version(hashed_password: str) -> str:
    return hmac.new(
        settings.jwt_secret_key.encode("utf-8"),
        b"password-version:" + hashed_password.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def create_access_token(user_id: int, hashed_password: str) -> str:
    now = datetime.now(timezone.utc)

    expiration = now + timedelta(
        minutes=settings.access_token_expire_minutes
    )

    payload = {
        "user_id": user_id,
        "iat": now,
        "nbf": now,
        "exp": expiration,
        "iss": TOKEN_ISSUER,
        "aud": TOKEN_AUDIENCE,
        "jti": uuid4().hex,
        "token_type": "access",
        "pwd_version": get_password_version(hashed_password),
    }

    return jwt.encode(
        payload,
        settings.jwt_secret_key,
        algorithm=settings.jwt_algorithm,
    )


def decode_access_token(token: str) -> dict:
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
        issuer=TOKEN_ISSUER,
        audience=TOKEN_AUDIENCE,
        options={
            "require": [
                "user_id",
                "iat",
                "nbf",
                "exp",
                "iss",
                "aud",
                "jti",
                "token_type",
                "pwd_version",
            ]
        },
    )

    user_id = payload["user_id"]

    if type(user_id) is not int or user_id <= 0:
        raise jwt.InvalidTokenError("Invalid user ID")

    if payload["token_type"] != "access":
        raise jwt.InvalidTokenError("Invalid token type")

    if not isinstance(payload["pwd_version"], str):
        raise jwt.InvalidTokenError("Invalid password version")

    return payload