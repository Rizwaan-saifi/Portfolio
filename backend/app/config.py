from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str = "mongodb://localhost:27017"
    db_name: str = "portfolio"
    admin_passcode_hash: str
    jwt_secret: str
    token_hours: int = 12
    cors_origins: str = "http://localhost:5173"
    max_resume_mb: int = 5
    resume_download_name: str = "Resume.pdf"
    env: str = "production"

    @field_validator("jwt_secret")
    @classmethod
    def secret_is_long_enough(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError("JWT_SECRET must be at least 32 characters long")
        return v

    @property
    def origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
