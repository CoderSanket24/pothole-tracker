class MlServiceError(Exception):
    def __init__(self, message: str, status_code: int = 500, error_code: str = "internal_error"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_code = error_code


class ImageValidationError(MlServiceError):
    def __init__(self, message: str, status_code: int = 400, error_code: str = "invalid_image"):
        super().__init__(message=message, status_code=status_code, error_code=error_code)


class ModelNotLoadedError(MlServiceError):
    def __init__(self, message: str = "YOLOv8 model is not loaded."):
        super().__init__(message=message, status_code=503, error_code="model_not_loaded")
