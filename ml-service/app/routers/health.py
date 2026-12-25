from fastapi import APIRouter, Depends, Response, status

from app.dependencies import get_model_service
from app.schemas import HealthResponse
from app.services.yolo_service import YoloModelService

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
def health_check(
    response: Response,
    model_service: YoloModelService = Depends(get_model_service),
) -> HealthResponse:
    if not model_service.is_loaded:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return HealthResponse(status="degraded", model_loaded=False)

    return HealthResponse(
        status="ok",
        model_loaded=True,
        model_name=model_service.model_name,
        class_names=model_service.class_names,
    )
