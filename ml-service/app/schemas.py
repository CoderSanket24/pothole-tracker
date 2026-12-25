from typing import Literal

from pydantic import BaseModel, Field

SeverityLevel = Literal["LOW", "MEDIUM", "HIGH"]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    model_loaded: bool
    model_name: str | None = None
    class_names: list[str] = Field(default_factory=list)


class BoundingBox(BaseModel):
    class_name: str
    confidence: float = Field(ge=0.0, le=1.0)
    x1: float = Field(ge=0.0)
    y1: float = Field(ge=0.0)
    x2: float = Field(ge=0.0)
    y2: float = Field(ge=0.0)
    area_ratio: float = Field(ge=0.0, le=1.0)


class ExifGps(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)


class DetectResponse(BaseModel):
    pothole_count: int = Field(ge=0)
    severity: SeverityLevel
    severity_score: float = Field(ge=0.0, le=100.0)
    max_confidence: float = Field(ge=0.0, le=1.0)
    boxes: list[BoundingBox]
    model_name: str
    conf_threshold: float = Field(ge=0.05, le=0.95)
    inference_ms: float = Field(ge=0.0)
    image_width: int = Field(gt=0)
    image_height: int = Field(gt=0)
    exif_gps: ExifGps | None = None
    original_rotated: bool
    original_image_b64: str
    annotated_image_b64: str
    image_media_type: str = "image/jpeg"
