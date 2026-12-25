import base64
import io

from fastapi.testclient import TestClient
from PIL import Image

from app.config import Settings
from app.main import create_app
from app.schemas import BoundingBox


class FakeYoloService:
    def __init__(self, loaded: bool = True, boxes: list[BoundingBox] | None = None) -> None:
        self._loaded = loaded
        self._boxes = boxes or []

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def model_name(self) -> str | None:
        return "fake-yolov8.pt" if self._loaded else None

    @property
    def class_names(self) -> list[str]:
        return ["pothole"] if self._loaded else []

    def predict(self, pil_rgb: Image.Image, conf_threshold: float) -> tuple[list[BoundingBox], float]:
        filtered = [b for b in self._boxes if b.confidence >= conf_threshold]
        return filtered, 12.34


def _sample_jpeg_bytes(width: int = 640, height: int = 480) -> bytes:
    img = Image.new("RGB", (width, height), color=(100, 100, 100))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _test_settings() -> Settings:
    return Settings(
        internal_api_key="test-secret-key",
        autoload_model=False,
        default_conf_threshold=0.25,
    )


def test_health_ok_when_loaded() -> None:
    app = create_app(model_service=FakeYoloService(loaded=True), settings=_test_settings())
    with TestClient(app) as client:
        res = client.get("/health", headers={"X-Correlation-ID": "trace-123"})
    assert res.status_code == 200
    assert res.headers["X-Correlation-ID"] == "trace-123"
    assert res.json() == {
        "status": "ok",
        "model_loaded": True,
        "model_name": "fake-yolov8.pt",
        "class_names": ["pothole"],
    }


def test_health_degraded_when_not_loaded() -> None:
    app = create_app(model_service=FakeYoloService(loaded=False), settings=_test_settings())
    with TestClient(app) as client:
        res = client.get("/health")
    assert res.status_code == 503
    assert res.json()["status"] == "degraded"
    assert res.json()["model_loaded"] is False


def test_detect_requires_valid_internal_api_key() -> None:
    app = create_app(model_service=FakeYoloService(loaded=True), settings=_test_settings())
    files = {"file": ("road.jpg", _sample_jpeg_bytes(), "image/jpeg")}
    with TestClient(app) as client:
        missing = client.post("/internal/detect", files=files)
        wrong = client.post(
            "/internal/detect",
            files=files,
            headers={"X-Internal-API-Key": "wrong-key"},
        )
    assert missing.status_code == 401
    assert wrong.status_code == 401


def test_detect_returns_boxes_severity_and_images() -> None:
    boxes = [
        BoundingBox(
            class_name="pothole",
            confidence=0.84,
            x1=100.0,
            y1=100.0,
            x2=340.0,
            y2=300.0,
            area_ratio=0.15625,
        ),
        BoundingBox(
            class_name="pothole",
            confidence=0.20,
            x1=10.0,
            y1=10.0,
            x2=50.0,
            y2=50.0,
            area_ratio=0.0052,
        ),
    ]
    app = create_app(model_service=FakeYoloService(loaded=True, boxes=boxes), settings=_test_settings())
    files = {"file": ("road.jpg", _sample_jpeg_bytes(), "image/jpeg")}
    with TestClient(app) as client:
        res = client.post(
            "/internal/detect",
            files=files,
            data={"conf": "0.30"},
            headers={
                "X-Internal-API-Key": "test-secret-key",
                "X-Correlation-ID": "spring-abc-001",
            },
        )
    assert res.status_code == 200
    assert res.headers["X-Correlation-ID"] == "spring-abc-001"
    body = res.json()
    assert body["pothole_count"] == 1
    assert body["model_name"] == "fake-yolov8.pt"
    assert body["conf_threshold"] == 0.30
    assert body["inference_ms"] == 12.34
    assert body["severity"] == "MEDIUM"
    assert body["max_confidence"] == 0.84
    assert body["image_width"] == 640
    assert body["image_height"] == 480
    assert base64.b64decode(body["original_image_b64"]).startswith(b"\xff\xd8")
    assert base64.b64decode(body["annotated_image_b64"]).startswith(b"\xff\xd8")


def test_detect_rejects_invalid_file_and_conf() -> None:
    app = create_app(model_service=FakeYoloService(loaded=True), settings=_test_settings())
    with TestClient(app) as client:
        bad_img = client.post(
            "/internal/detect",
            files={"file": ("fake.jpg", b"hello world", "image/jpeg")},
            headers={"X-Internal-API-Key": "test-secret-key"},
        )
        bad_conf = client.post(
            "/internal/detect",
            files={"file": ("road.jpg", _sample_jpeg_bytes(), "image/jpeg")},
            data={"conf": "1.5"},
            headers={"X-Internal-API-Key": "test-secret-key"},
        )
    assert bad_img.status_code == 400
    assert bad_conf.status_code == 422
