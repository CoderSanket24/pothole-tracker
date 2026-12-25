from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "best.pt"
SAMPLE_IMAGE = Path(r"d:\College\FY SEM-II\pothole\datasets training\image.png")


@pytest.mark.skipif(
    not MODEL_PATH.exists() or not SAMPLE_IMAGE.exists(),
    reason="Smoke test requires ml-service/models/best.pt and sample road image.",
)
def test_real_yolo_model_smoke_inference() -> None:
    smoke_settings = Settings(
        internal_api_key="smoke-key",
        model_path=str(MODEL_PATH),
        autoload_model=True,
    )
    app = create_app(settings=smoke_settings)
    with TestClient(app) as client:
        health_res = client.get("/health")
        assert health_res.status_code == 200
        health_body = health_res.json()
        assert health_body["model_loaded"] is True
        assert health_body["model_name"] == "best.pt"
        assert "pothole" in health_body["class_names"]

        raw_bytes = SAMPLE_IMAGE.read_bytes()
        detect_res = client.post(
            "/internal/detect",
            files={"file": ("image.png", raw_bytes, "image/png")},
            data={"conf": "0.25"},
            headers={"X-Internal-API-Key": "smoke-key"},
        )
        assert detect_res.status_code == 200
        body = detect_res.json()
        assert body["model_name"] == "best.pt"
        assert body["pothole_count"] >= 1
        assert body["inference_ms"] > 0.0
        assert body["severity"] in {"LOW", "MEDIUM", "HIGH"}
