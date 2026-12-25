import base64
import io

import numpy as np
import pytest
from PIL import ExifTags, Image

from app.exceptions import ImageValidationError
from app.schemas import BoundingBox
from app.services.image_service import (
    draw_annotations,
    encode_jpeg_base64,
    extract_exif_gps,
    validate_and_prepare_image,
)


def _make_image_bytes(
    width: int = 400,
    height: int = 300,
    fmt: str = "JPEG",
    exif: Image.Exif | None = None,
) -> bytes:
    img = Image.new("RGB", (width, height), color=(120, 120, 120))
    buf = io.BytesIO()
    save_kwargs = {"format": fmt}
    if exif is not None:
        save_kwargs["exif"] = exif.tobytes()
    img.save(buf, **save_kwargs)
    return buf.getvalue()


def test_valid_jpeg_png_webp() -> None:
    for fmt in ("JPEG", "PNG", "WEBP"):
        prepared = validate_and_prepare_image(
            _make_image_bytes(320, 240, fmt=fmt),
            max_upload_bytes=10 * 1024 * 1024,
            max_image_pixels=40_000_000,
        )
        assert prepared.width == 320
        assert prepared.height == 240
        assert prepared.exif_gps is None
        assert prepared.original_rotated is False


def test_rejects_empty_and_non_image_bytes() -> None:
    with pytest.raises(ImageValidationError) as exc_empty:
        validate_and_prepare_image(b"", 1024 * 1024, 1_000_000)
    assert exc_empty.value.status_code == 400

    with pytest.raises(ImageValidationError) as exc_bad:
        validate_and_prepare_image(b"not an image payload", 1024 * 1024, 1_000_000)
    assert exc_bad.value.status_code == 400


def test_rejects_unsupported_format_gif() -> None:
    gif_bytes = _make_image_bytes(100, 100, fmt="GIF")
    with pytest.raises(ImageValidationError) as exc:
        validate_and_prepare_image(gif_bytes, 1024 * 1024, 1_000_000)
    assert exc.value.status_code == 415


def test_rejects_oversized_file() -> None:
    img_bytes = _make_image_bytes(200, 200, fmt="PNG")
    with pytest.raises(ImageValidationError) as exc:
        validate_and_prepare_image(img_bytes, max_upload_bytes=50, max_image_pixels=1_000_000)
    assert exc.value.status_code == 413


def test_exif_orientation_transposes_upright() -> None:
    exif = Image.Exif()
    exif[274] = 6  # Rotate 90 CW
    raw = _make_image_bytes(400, 200, fmt="JPEG", exif=exif)
    prepared = validate_and_prepare_image(raw, 5 * 1024 * 1024, 40_000_000)
    assert prepared.original_rotated is True
    assert prepared.width == 200
    assert prepared.height == 400


def test_exif_gps_parsing_ne_and_sw() -> None:
    exif_ne = Image.Exif()
    exif_ne[ExifTags.IFD.GPSInfo] = {
        1: "N",
        2: (18.0, 31.0, 13.44),
        3: "E",
        4: (73.0, 51.0, 24.12),
    }
    raw_ne = _make_image_bytes(200, 200, fmt="JPEG", exif=exif_ne)
    with Image.open(io.BytesIO(raw_ne)) as img:
        gps = extract_exif_gps(img)
    assert gps is not None
    assert gps.latitude == pytest.approx(18.5204, abs=1e-4)
    assert gps.longitude == pytest.approx(73.8567, abs=1e-4)

    exif_sw = Image.Exif()
    exif_sw[ExifTags.IFD.GPSInfo] = {
        1: "S",
        2: (33.0, 52.0, 0.0),
        3: "W",
        4: (70.0, 40.0, 0.0),
    }
    raw_sw = _make_image_bytes(200, 200, fmt="JPEG", exif=exif_sw)
    with Image.open(io.BytesIO(raw_sw)) as img:
        gps_sw = extract_exif_gps(img)
    assert gps_sw is not None
    assert gps_sw.latitude == pytest.approx(-33.8667, abs=1e-4)
    assert gps_sw.longitude == pytest.approx(-70.6667, abs=1e-4)


def test_exif_gps_ignores_unfixed_zero_coordinates() -> None:
    exif_zero = Image.Exif()
    exif_zero[ExifTags.IFD.GPSInfo] = {
        1: "N",
        2: (0.0, 0.0, 0.0),
        3: "E",
        4: (0.0, 0.0, 0.0),
    }
    raw_zero = _make_image_bytes(100, 100, fmt="JPEG", exif=exif_zero)
    with Image.open(io.BytesIO(raw_zero)) as img:
        assert extract_exif_gps(img) is None


def test_draw_annotations_and_encode_jpeg() -> None:
    base = Image.new("RGB", (640, 480), color=(90, 95, 100))
    boxes = [
        BoundingBox(
            class_name="pothole",
            confidence=0.87,
            x1=120.0,
            y1=100.0,
            x2=340.0,
            y2=280.0,
            area_ratio=0.1289,
        )
    ]
    annotated = draw_annotations(base, boxes, "MEDIUM")
    assert annotated.size == (640, 480)
    assert not np.array_equal(np.array(base), np.array(annotated))

    encoded = encode_jpeg_base64(annotated)
    decoded = base64.b64decode(encoded)
    with Image.open(io.BytesIO(decoded)) as out_img:
        assert out_img.format == "JPEG"
        assert out_img.size == (640, 480)
        assert not out_img.getexif()
