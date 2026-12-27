from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Fieldwork Supply AI Service"
    app_env: str = "development"
    app_debug: bool = True
    ai_host: str = "127.0.0.1"
    ai_port: int = 8000

    backend_api_url: str = "http://127.0.0.1:4000/api/v1"
    backend_service_token: str = ""

    redis_url: str = "redis://127.0.0.1:6379/1"
    allowed_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:4000,http://127.0.0.1:4000"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
