# =============================================================================
# Pothole Tracker - Local Development Launcher (Windows PowerShell)
# Starts ml-service (:8001), Spring Boot (:8080), and Vite (:5173).
# =============================================================================

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

$MlDir = Join-Path $RepoRoot "ml-service"
$BackendDir = Join-Path $RepoRoot "backend"
$FrontendDir = Join-Path $RepoRoot "frontend"

$MlPython = Join-Path $MlDir ".venv\Scripts\python.exe"
$BackendEnv = Join-Path $BackendDir ".env"
$MlEnv = Join-Path $MlDir ".env"
$FrontendEnv = Join-Path $FrontendDir ".env"

if (-not (Test-Path $MlPython)) {
    throw "Missing ml-service virtual environment at $MlPython. See README.md for Phase 2 setup."
}
if (-not (Test-Path $MlEnv)) {
    throw "Missing ml-service/.env. Copy ml-service/.env.example to ml-service/.env first."
}
if (-not (Test-Path $BackendEnv)) {
    throw "Missing backend/.env. Copy backend/.env.example to backend/.env first."
}
if (-not (Test-Path $FrontendEnv)) {
    Copy-Item (Join-Path $FrontendDir ".env.example") $FrontendEnv
    Write-Host "Created frontend/.env from .env.example."
}

Write-Host "Starting FastAPI ML service on http://127.0.0.1:8001 ..."
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$MlDir'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload"
) | Out-Null

Write-Host "Starting Spring Boot API on http://localhost:8080 ..."
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "`$env:ML_SERVICE_BASE_URL='http://127.0.0.1:8001'; Set-Location '$BackendDir'; .\mvnw.cmd spring-boot:run"
) | Out-Null

Write-Host "Starting React Frontend on http://localhost:5173 ..."
Start-Process powershell -ArgumentList @(
    "-NoExit",
    "-Command",
    "Set-Location '$FrontendDir'; npm run dev"
) | Out-Null

Write-Host ""
Write-Host "All three services launched in separate windows:"
Write-Host "  Frontend   : http://localhost:5173"
Write-Host "  Admin UI   : http://localhost:5173/admin"
Write-Host "  Swagger UI : http://localhost:8080/swagger-ui.html"
Write-Host "  Health     : http://localhost:8080/actuator/health"
Write-Host "  ML Docs    : http://127.0.0.1:8001/docs"
