from collections.abc import Sequence

from app.schemas import BoundingBox, SeverityLevel

LOW_THRESHOLD = 30.0
HIGH_THRESHOLD = 65.0


def calculate_severity(
    boxes: Sequence[BoundingBox],
    image_width: int,
    image_height: int,
) -> tuple[SeverityLevel, float, float]:
    """Compute an explainable severity estimate from bounding-box coverage and count.

    Returns (severity_level, severity_score_0_to_100, max_confidence).
    This is a visual coverage heuristic, not a physical depth measurement.
    """
    if image_width <= 0 or image_height <= 0:
        raise ValueError("Image dimensions must be positive.")

    image_area = float(image_width * image_height)
    area_ratios: list[float] = []
    max_confidence = 0.0

    for box in boxes:
        x1 = max(0.0, min(float(image_width), box.x1))
        y1 = max(0.0, min(float(image_height), box.y1))
        x2 = max(0.0, min(float(image_width), box.x2))
        y2 = max(0.0, min(float(image_height), box.y2))
        width = x2 - x1
        height = y2 - y1
        if width <= 0.0 or height <= 0.0:
            continue
        area_ratios.append((width * height) / image_area)
        if box.confidence > max_confidence:
            max_confidence = box.confidence

    if not area_ratios:
        return "LOW", 0.0, 0.0

    count = len(area_ratios)
    total_area_ratio = sum(area_ratios)
    max_box_ratio = max(area_ratios)

    raw_score = (max_box_ratio * 220.0) + (total_area_ratio * 120.0) + ((count - 1) * 12.0)
    score = round(min(100.0, max(0.0, raw_score)), 2)

    if score >= HIGH_THRESHOLD:
        level: SeverityLevel = "HIGH"
    elif score >= LOW_THRESHOLD:
        level = "MEDIUM"
    else:
        level = "LOW"

    return level, score, round(max_confidence, 4)
