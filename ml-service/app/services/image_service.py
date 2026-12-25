import base64
import io
import math
from dataclasses import dataclass
from typing import Any

import cv2
import numpy as np
from PIL import ExifTags, Image, ImageOps, UnidentifiedImageError

from app.exceptions import ImageValidationError
from app.schemas import BoundingBox, ExifGps, SeverityLevel

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
_ORIENTATION_TAG = 274
_GPS_IFD_TAG = ExifTags.IFD.GPSInfo

# RGB color palette matching frontend SeverityBadge styles.
_SEVERITY_COLORS_RGB: dict[SeverityLevel, tuple[int, int, int]] = {
    "LOW": (5, 150, 105),      # Emerald 600
    "MEDIUM": (217, 119, 6),   # Amber 600
    "HIGH": (220, 38, 38),     # Red 600
}


@dataclass(frozen=True)
class PreparedImage:
    pil_rgb: Image.Image
    width: int
    height: int
    exif_gps: ExifGps | None
    original_rotated: bool


def _rational_to_float(value: Any) -> float:
    if isinstance(value, tuple) and len(value) == 2:
        num, den = float(value[0]), float(value[1])
        if den == 0.0:
            raise ValueError("Zero denominator in GPS rational.")
        return num / den
    return float(value)


def _dms_to_decimal(dms: Any, ref: Any) -> float:
    if not isinstance(dms, (tuple, list)) or len(dms) != 3:
        raise ValueError("Invalid DMS GPS tuple.")
    degrees = _rational_to_float(dms[0])
    minutes = _rational_to_float(dms[1])
    seconds = _rational_to_float(dms[2])
    decimal = degrees + (minutes / 60.0) + (seconds / 3600.0)

    if isinstance(ref, bytes):
        ref_str = ref.decode("ascii", errors="ignore").strip().upper()
    else:
        ref_str = str(ref).strip().upper()

    if ref_str in {"S", "W"}:
        decimal = -decimal
    elif ref_str not in {"N", "E"}:
        raise ValueError(f"Unsupported GPS reference: {ref_str!r}")
    return decimal


def extract_exif_gps(image: Image.Image) -> ExifGps | None:
    """Safely extract decimal GPS coordinates from EXIF metadata before stripping."""
    try:
        exif = image.getexif()
        if not exif:
            return None
        gps_ifd = exif.get_ifd(_GPS_IFD_TAG)
        if not gps_ifd:
            return None

        gps_lat = gps_ifd.get(2)
        gps_lat_ref = gps_ifd.get(1)
        gps_lon = gps_ifd.get(4)
        gps_lon_ref = gps_ifd.get(3)

        if gps_lat is None or gps_lat_ref is None or gps_lon is None or gps_lon_ref is None:
            return None

        lat = _dms_to_decimal(gps_lat, gps_lat_ref)
        lon = _dms_to_decimal(gps_lon, gps_lon_ref)

        if not (math.isfinite(lat) and math.isfinite(lon)):
            return None
        if not (-90.0 <= lat <= 90.0 and -180.0 <= lon <= 180.0):
            return None
        # Ignore unfixed (0, 0) coordinates written by some cameras.
        if abs(lat) < 1e-9 and abs(lon) < 1e-9:
            return None

        return ExifGps(latitude=round(lat, 7), longitude=round(lon, 7))
    except Exception:
        return None


def validate_and_prepare_image(
    raw_bytes: bytes,
    max_upload_bytes: int,
    max_image_pixels: int,
) -> PreparedImage:
    """Validate raw image bytes, parse EXIF GPS, and normalize orientation to upright RGB."""
    if not raw_bytes:
        raise ImageValidationError("Uploaded image file is empty.", status_code=400, error_code="empty_file")

    if len(raw_bytes) > max_upload_bytes:
        limit_mb = max_upload_bytes // (1024 * 1024)
        raise ImageValidationError(
            f"Image exceeds maximum allowed size of {limit_mb} MB.",
            status_code=413,
            error_code="file_too_large",
        )

    previous_max_pixels = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = max_image_pixels
    try:
        try:
            with Image.open(io.BytesIO(raw_bytes)) as probe:
                detected_format = (probe.format or "").upper()
                if detected_format not in ALLOWED_IMAGE_FORMATS:
                    raise ImageValidationError(
                        "Unsupported image format. Allowed formats: JPEG, PNG, WEBP.",
                        status_code=415,
                        error_code="unsupported_media_type",
                    )
                if probe.width * probe.height > max_image_pixels:
                    raise ImageValidationError(
                        "Image resolution exceeds maximum allowed pixel limit.",
                        status_code=413,
                        error_code="image_too_large",
                    )
                probe.verify()
        except Image.DecompressionBombError as exc:
            raise ImageValidationError(
                "Image resolution exceeds maximum allowed pixel limit.",
                status_code=413,
                error_code="image_too_large",
            ) from exc
        except (UnidentifiedImageError, OSError, SyntaxError) as exc:
            raise ImageValidationError(
                "Uploaded file is not a valid image.",
                status_code=400,
                error_code="invalid_image",
            ) from exc

        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                exif_gps = extract_exif_gps(img)
                exif = img.getexif()
                orientation = exif.get(_ORIENTATION_TAG, 1) if exif else 1
                original_rotated = orientation in {2, 3, 4, 5, 6, 7, 8}

                upright = ImageOps.exif_transpose(img)
                rgb_image = upright.convert("RGB")
                # Detach from underlying buffer so stream closes cleanly.
                rgb_image.load()
        except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as exc:
            raise ImageValidationError(
                "Failed to decode uploaded image.",
                status_code=400,
                error_code="corrupt_image",
            ) from exc
    finally:
        Image.MAX_IMAGE_PIXELS = previous_max_pixels

    return PreparedImage(
        pil_rgb=rgb_image,
        width=rgb_image.width,
        height=rgb_image.height,
        exif_gps=exif_gps,
        original_rotated=original_rotated,
    )


def draw_annotations(
    pil_rgb: Image.Image,
    boxes: list[BoundingBox],
    severity: SeverityLevel,
) -> Image.Image:
    """Render resolution-scaled bounding boxes and confidence pills onto an RGB image copy."""
    canvas = np.array(pil_rgb, dtype=np.uint8, copy=True)
    height, width = canvas.shape[:2]
    longest_side = max(width, height)

    box_color = _SEVERITY_COLORS_RGB[severity]
    text_color = (255, 255, 255)
    thickness = max(2, min(8, round(longest_side / 400)))
    font_scale = max(0.45, min(1.5, longest_side / 1200))
    font_thickness = max(1, min(3, round(thickness * 0.6)))
    pad_x = max(5, round(font_scale * 8))
    pad_y = max(4, round(font_scale * 6))
    font = cv2.FONT_HERSHEY_SIMPLEX

    for idx, box in enumerate(boxes, start=1):
        x1 = max(0, min(width - 1, int(round(box.x1))))
        y1 = max(0, min(height - 1, int(round(box.y1))))
        x2 = max(0, min(width - 1, int(round(box.x2))))
        y2 = max(0, min(height - 1, int(round(box.y2))))
        if x2 <= x1 or y2 <= y1:
            continue

        cv2.rectangle(canvas, (x1, y1), (x2, y2), box_color, thickness, lineType=cv2.LINE_AA)

        label = f"#{idx} {box.class_name} {box.confidence * 100:.0f}%"
        (text_w, text_h), baseline = cv2.getTextSize(label, font, font_scale, font_thickness)

        pill_w = text_w + (pad_x * 2)
        pill_h = text_h + baseline + (pad_y * 2)

        # Place label above the box if space permits; otherwise clamp cleanly inside the top edge.
        pill_y1 = y1 - pill_h
        if pill_y1 < 0:
            pill_y1 = min(y1, max(0, height - pill_h))
        pill_y2 = min(height, pill_y1 + pill_h)

        pill_x1 = min(x1, max(0, width - pill_w))
        pill_x2 = min(width, pill_x1 + pill_w)

        cv2.rectangle(canvas, (pill_x1, pill_y1), (pill_x2, pill_y2), box_color, thickness=-1)
        text_org = (pill_x1 + pad_x, pill_y2 - pad_y - baseline)
        cv2.putText(
            canvas,
            label,
            text_org,
            font,
            font_scale,
            text_color,
            font_thickness,
            lineType=cv2.LINE_AA,
        )

    return Image.fromarray(canvas, mode="RGB")


def encode_jpeg_base64(pil_rgb: Image.Image, quality: int = 88) -> str:
    """Encode an upright RGB PIL image to metadata-stripped JPEG base64."""
    buffer = io.BytesIO()
    pil_rgb.save(buffer, format="JPEG", quality=quality, optimize=True)
    return base64.b64encode(buffer.getvalue()).decode("ascii")
