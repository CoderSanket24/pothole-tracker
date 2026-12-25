import logging
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from app.config import Settings, get_settings
from app.exceptions import MlServiceError
from app.logging_utils import (
    CORRELATION_ID_HEADER,
    configure_logging,
    correlation_id_var,
    sanitize_correlation_id,
)
from app.routers import detect, health
from app.services.yolo_service import YoloModelService

logger = logging.getLogger(__name__)


def create_app(
    model_service: YoloModelService | None = None,
    settings: Settings | None = None,
) -> FastAPI:
    active_settings = settings or get_settings()
    configure_logging(active_settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        service = model_service
        if service is None:
            service = YoloModelService(
                model_path=active_settings.resolved_model_path,
                imgsz=active_settings.imgsz,
            )
            if active_settings.autoload_model:
                try:
                    service.load()
                except Exception:
                    logger.exception(
                        "Failed to load YOLO model at '%s'. Service will report degraded health.",
                        active_settings.resolved_model_path,
                    )
        app.state.model_service = service
        yield

    application = FastAPI(
        title="Pothole Tracker ML Inference Service",
        version="1.0.0",
        description="Stateless internal FastAPI worker serving YOLOv8 pothole detection.",
        lifespan=lifespan,
    )
    if settings is not None:
        application.dependency_overrides[get_settings] = lambda: active_settings

    @application.middleware("http")
    async def correlation_id_middleware(request: Request, call_next):
        incoming_id = sanitize_correlation_id(request.headers.get(CORRELATION_ID_HEADER))
        corr_id = incoming_id or str(uuid.uuid4())
        token = correlation_id_var.set(corr_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
            elapsed_ms = (time.perf_counter() - start) * 1000.0
            response.headers[CORRELATION_ID_HEADER] = corr_id
            logger.info(
                "%s %s -> %d (%.1f ms)",
                request.method,
                request.url.path,
                response.status_code,
                elapsed_ms,
            )
            return response
        finally:
            correlation_id_var.reset(token)

    @application.exception_handler(MlServiceError)
    async def ml_service_error_handler(_: Request, exc: MlServiceError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={"error": exc.error_code, "detail": exc.message},
        )

    application.include_router(health.router)
    application.include_router(detect.router)
    return application


app = create_app()
