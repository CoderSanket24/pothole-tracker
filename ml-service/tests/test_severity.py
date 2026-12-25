from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.schemas import BoundingBox
from app.services.severity import calculate_severity


def _box(x1: float, y1: float, x2: float, y2: float, conf: float = 0.8) -> BoundingBox:
    area_ratio = max(0.0, (x2 - x1) * (y2 - y1)) / (1000.0 * 1000.0)
    return BoundingBox(
        class_name="pothole",
        confidence=conf,
        x1=x1,
        y1=y1,
        x2=x2,
        y2=y2,
        area_ratio=min(1.0, area_ratio),
    )


def test_empty_boxes_returns_low_zero() -> None:
    severity, score, max_conf = calculate_severity([], 1000, 1000)
    assert severity == "LOW"
    assert score == 0.0
    assert max_conf == 0.0


def test_small_single_box_is_low() -> None:
    # 100x100 in 1000x1000 = 1% area -> score = 2.2 + 1.2 = 3.4
    severity, score, max_conf = calculate_severity([_box(10, 10, 110, 110, 0.72)], 1000, 1000)
    assert severity == "LOW"
    assert score == 3.4
    assert max_conf == 0.72


def test_medium_box_is_medium() -> None:
    # 300x400 in 1000x1000 = 12% area -> score = 26.4 + 14.4 = 40.8
    severity, score, max_conf = calculate_severity([_box(0, 0, 300, 400, 0.91)], 1000, 1000)
    assert severity == "MEDIUM"
    assert score == 40.8
    assert max_conf == 0.91


def test_multiple_large_boxes_is_high_and_capped() -> None:
    boxes = [
        _box(0, 0, 600, 500, 0.88),
        _box(500, 500, 1000, 1000, 0.93),
        _box(100, 600, 400, 900, 0.61),
    ]
    severity, score, max_conf = calculate_severity(boxes, 1000, 1000)
    assert severity == "HIGH"
    assert score == 100.0
    assert max_conf == 0.93


def test_out_of_bounds_boxes_are_clamped() -> None:
    # Negative coords rejected by Pydantic schema
    with pytest.raises(ValidationError):
        _box(-200, -200, 200, 200, 0.5)

    # Box extending past upper bounds is clamped cleanly inside calculate_severity
    severity, score, max_conf = calculate_severity([_box(800, 800, 1500, 1500, 0.5)], 1000, 1000)
    # Clamped to 200x200 = 4% area -> score = 8.8 + 4.8 = 13.6
    assert severity == "LOW"
    assert score == 13.6
    assert max_conf == 0.5

    # Defense-in-depth: calculate_severity also clamps negative coords if given raw objects
    raw_box = SimpleNamespace(x1=-200.0, y1=-200.0, x2=200.0, y2=200.0, confidence=0.5)
    severity_neg, score_neg, max_conf_neg = calculate_severity([raw_box], 1000, 1000)
    assert severity_neg == "LOW"
    assert score_neg == 13.6
    assert max_conf_neg == 0.5
