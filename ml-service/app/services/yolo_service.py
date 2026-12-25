import logging
import threading
import time
from pathlib import Path

from PIL import Image

from app.exceptions import ModelNotLoadedError
from app.schemas import BoundingBox

logger = logging.getLogger(__name__)


class YoloModelService:
    """Thread-safe singleton wrapper around an Ultralytics YOLO checkpoint."""

    def __init__(self, model_path: Path, imgsz: int = 640) -> None:
        self._model_path = model_path
        self._imgsz = imgsz
        self._model = None
        self._model_name: str | None = None
        self._class_names: list[str] = []
        self._lock = threading.Lock()

    @property
    def is_loaded(self) -> bool:
        return self._model is not None

    @property
    def model_name(self) -> str | None:
        return self._model_name

    @property
    def class_names(self) -> list[str]:
        return list(self._class_names)

    def load(self) -> None:
        if not self._model_path.exists():
            raise FileNotFoundError(f"Model checkpoint not found at: {self._model_path}")

        from ultralytics import YOLO

        start = time.perf_counter()
        model = YOLO(str(self._model_path))
        elapsed_ms = (time.perf_counter() - start) * 1000.0

        raw_names = getattr(model, "names", {})
        if isinstance(raw_names, dict):
            class_names = [str(raw_names[k]) for k in sorted(raw_names.keys())]
        elif isinstance(raw_names, (list, tuple)):
            class_names = [str(name) for name in raw_names]
        else:
            class_names = []

        with self._lock:
            self._model = model
            self._model_name = self._model_path.name
            self._class_names = class_names

        logger.info(
            "Loaded YOLO checkpoint '%s' in %.1f ms (classes=%s)",
            self._model_name,
            elapsed_ms,
            class_names,
        )

    def predict(self, pil_rgb: Image.Image, conf_threshold: float) -> tuple[list[BoundingBox], float]:
        if self._model is None:
            raise ModelNotLoadedError()

        width, height = pil_rgb.width, pil_rgb.height
        image_area = float(width * height)

        with self._lock:
            start = time.perf_counter()
            results = self._model.predict(
                source=pil_rgb,
                conf=conf_threshold,
                imgsz=self._imgsz,
                verbose=False,
            )
            inference_ms = round((time.perf_counter() - start) * 1000.0, 2)

        boxes_out: list[BoundingBox] = []
        if not results:
            return boxes_out, inference_ms

        result = results[0]
        raw_boxes = result.boxes
        if raw_boxes is None or len(raw_boxes) == 0:
            return boxes_out, inference_ms

        names_map = result.names if isinstance(result.names, dict) else {}
        xyxy_list = raw_boxes.xyxy.tolist()
        conf_list = raw_boxes.conf.tolist()
        cls_list = raw_boxes.cls.tolist()

        for coords, conf, cls_id in zip(xyxy_list, conf_list, cls_list):
            x1 = max(0.0, min(float(width), float(coords[0])))
            y1 = max(0.0, min(float(height), float(coords[1])))
            x2 = max(0.0, min(float(width), float(coords[2])))
            y2 = max(0.0, min(float(height), float(coords[3])))
            box_w = x2 - x1
            box_h = y2 - y1
            if box_w <= 0.0 or box_h <= 0.0:
                continue

            class_idx = int(cls_id)
            class_name = str(names_map.get(class_idx, "pothole"))
            area_ratio = round(min(1.0, (box_w * box_h) / image_area), 6)

            boxes_out.append(
                BoundingBox(
                    class_name=class_name,
                    confidence=round(float(conf), 4),
                    x1=round(x1, 2),
                    y1=round(y1, 2),
                    x2=round(x2, 2),
                    y2=round(y2, 2),
                    area_ratio=area_ratio,
                )
            )

        boxes_out.sort(key=lambda b: b.confidence, reverse=True)
        return boxes_out, inference_ms
