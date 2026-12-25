import logging

from fastapi import APIRouter, Depends, File, Form, UploadFile
from fastapi.concurrency import run_in_threadpool

from app.config import Settings, get_settings
from app.dependencies import get_model_service, verify_internal_api_key
from app.exceptions import ImageValidationError, ModelNotLoadedError
from app.schemas import DetectResponse
from app.services.image_service import (
    draw_annotations,
    encode_jpeg_base64,
    validate_and_prepare_image,
)
from app.services.severity import calculate_severity
from app.services.yolo_service import YoloModelService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/internal", tags=["inference"])

_READ_CHUNK_BYTES = 64 * 1024


async def _read_upload_bounded(upload: UploadFile, max_bytes: int) -> bytes:
    """Stream upload in chunks so oversized payloads fail early without full buffering."""
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await upload.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            limit_mb = max_bytes // (1024 * 1024)
            raise ImageValidationError(
                f"Image exceeds maximum allowed size of {limit_mb} MB.",
                status_code=413,
                error_code="file_too_large",
            )
        chunks.append(chunk)
    return b"".join(chunks)


@router.post(
    "/detect",
    response_model=DetectResponse,
    dependencies=[Depends(verify_internal_api_key)],
)
async def detect_potholes(
    file: UploadFile = File(...),
    conf: float | None = Form(default=None, ge=0.05, le=0.95),
    settings: Settings = Depends(get_settings),
    model_service: YoloModelService = Depends(get_model_service),
) -> DetectResponse:
    if not model_service.is_loaded:
        raise ModelNotLoadedError()

    effective_conf = conf if conf is not None else settings.default_conf_threshold

    try:
        raw_bytes = await _read_upload_bounded(file, settings.max_upload_bytes)
    finally:
        await file.close()

    prepared = await run_in_threadpool(
        validate_and_prepare_image,
        raw_bytes,
        settings.max_upload_bytes,
        settings.max_image_pixels,
    )

    boxes, inference_ms = await run_in_threadpool(
        model_service.predict,
        prepared.pil_rgb,
        effective_conf,
    )

    severity, severity_score, max_confidence = calculate_severity(
        boxes,
        prepared.width,
        prepared.height,
    )

    annotated_rgb = await run_in_threadpool(
        draw_annotations,
        prepared.pil_rgb,
        boxes,
        severity,
    )

    original_b64 = await run_in_threadpool(encode_jpeg_base64, prepared.pil_rgb, settings.jpeg_quality)
    annotated_b64 = await run_in_threadpool(encode_jpeg_base64, annotated_rgb, settings.jpeg_quality)

    logger.info(
        "Detection finished: count=%d severity=%s score=%.2f conf=%.2f inference_ms=%.2f size=%dx%d rotated=%s gps=%s",
        len(boxes),
        severity,
        severity_score,
        effective_conf,
        inference_ms,
        prepared.width,
        prepared.height,
        prepared.original_rotated,
        prepared.exif_gps is not None,
    )

    return DetectResponse(
        pothole_count=len(boxes),
        severity=severity,
        severity_score=severity_score,
        max_confidence=max_confidence,
        boxes=boxes,
        model_name=model_service.model_name or "unknown",
        conf_threshold=effective_conf,
        inference_ms=inference_ms,
        image_width=prepared.width,
        image_height=prepared.height,
        exif_gps=prepared.exif_gps,
        original_rotated=prepared.original_rotated,
        original_image_b64=original_b64,
        annotated_image_b64=annotated_b64,
    )
