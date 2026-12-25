from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    host: str = "127.0.0.1"
    port: int = 8001
    log_level: str = "INFO"

    internal_api_key: str = Field(default="")

    model_path: str = "models/best.pt"
    default_conf_threshold: float = Field(default=0.25, ge=0.05, le=0.95)
    max_upload_mb: int = Field(default=10, ge=1, le=50)
    max_image_pixels: int = Field(default=40_000_000, ge=100_000)
    jpeg_quality: int = Field(default=88, ge=50, le=98)
    imgsz: int = Field(default=640, ge=160, le=1280)
    autoload_model: bool = True

    @property
    def max_upload_bytes(self) -> int:
        return self.max_upload_mb * 1024 * 1024

    @property
    def resolved_model_path(self) -> Path:
        candidate = Path(self.model_path)
        if candidate.is_absolute():
            return candidate
        return (BASE_DIR / candidate).resolve()


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
