# Pothole Tracker

A full-stack **Pothole Detection & Civic Tracking** platform using a clean polyglot microservices architecture: **React (Vite + TypeScript)** → **Spring Boot (Java)** → **FastAPI (Python / YOLOv8)**, backed by **PostgreSQL**.

Users upload or capture a road photo, preview YOLOv8 bounding boxes and estimated severity before submitting, confirm location (EXIF GPS, browser GPS, or map pin), and track reported potholes across an interactive map, searchable explorer, analytics dashboard, and JWT-protected admin triage workflow.

---

## Architecture

```mermaid
flowchart LR
    User["Browser / Mobile Camera"] --> FE["React + Vite + TS (SPA)"]
    FE -->|"Public REST API + JWT"| SB["Spring Boot Core API"]
    SB -->|"JPA + Flyway"| PG[("PostgreSQL")]
    SB -->|"StorageService"| FS["Local Media (Swappable to S3 / GCS)"]
    SB -->|"POST /internal/detect (API Key + Correlation ID)"| ML["FastAPI ML Microservice (Stateless)"]
    ML --> YOLO["YOLOv8 Singleton (MODEL_PATH)"]
    SB -.->|"Optional (Timeout + Cache)"| NOM["OSM Nominatim"]
    FE -->|"Map Tiles"| OSM["OpenStreetMap"]
```

### Design Principles
- **Single public gateway:** The browser talks only to Spring Boot (`:8080`). `ml-service` (`:8001`) is internal-only and protected by `X-Internal-API-Key`.
- **Single database owner:** Only Spring Boot accesses PostgreSQL (via Spring Data JPA + Flyway). `ml-service` is completely stateless with zero DB connections or shared filesystem paths.
- **Pluggable model:** Swap in any newly trained YOLOv8 `.pt` checkpoint via `MODEL_PATH` without modifying application code.
- **Cloud-ready seams:** Storage lives behind `StorageService` (local disk now; swappable to S3/GCS later).

---

## Repository Structure

```text
pothole-tracker/
├── backend/       # Spring Boot core API, PostgreSQL + Flyway, security, storage
├── ml-service/    # Stateless FastAPI YOLOv8 inference worker + models/
├── frontend/      # React + Vite + TypeScript + Tailwind CSS + Leaflet + Recharts
├── scripts/       # Local dev launcher scripts
├── .gitignore
└── README.md
```

---

## Local Prerequisites

| Tool | Expected Version / Notes |
| :--- | :--- |
| **JDK** | JDK 25 (`C:\Program Files\Java\jdk-25.0.2`) — Maven Wrapper (`mvnw`) will be committed in Phase 3 |
| **Python** | Python 3.13 (`ml-service/.venv` isolated virtual environment created in Phase 2) |
| **Node.js** | Node 24+ with `npm` (frontend scaffolded in Phase 4) |
| **PostgreSQL** | PostgreSQL 18 (`C:\Program Files\PostgreSQL\18`) — create a database named `pothole_tracker` before Phase 3 |
| **Git** | Git 2.x |

### Model Checkpoint Placement
Trained `.pt` weights are gitignored by default (`ml-service/models/*.pt`). Before starting Phase 2, copy your chosen trained YOLOv8 checkpoint into `ml-service/models/` and point `MODEL_PATH` in `ml-service/.env` to it.

---

## Environment Templates

Copy each example file to `.env` before running its corresponding service:
- `backend/.env.example` → `backend/.env`
- `ml-service/.env.example` → `ml-service/.env`
- `frontend/.env.example` → `frontend/.env`

Never commit real `.env` files or secrets.

---

## Build Roadmap (Phase by Phase)

| Phase | Branch | Status | Scope |
| :--- | :--- | :--- | :--- |
| **Phase 1** | `feat/phase-1-repo-setup` | Completed | Monorepo skeleton, `.gitignore`, env templates, baseline `README.md` |
| **Phase 2** | `feat/phase-2-ml-service` | Completed | Stateless FastAPI YOLOv8 worker + `pytest` |
| **Phase 3** | `feat/phase-3-spring-backend` | Completed | Spring Boot REST API + PostgreSQL + Flyway + `RestClient` |
| **Phase 4** | `feat/phase-4-react-frontend` | Completed | React + TypeScript SPA (Detect, Map, Reports, Detail, Dashboard) |
| **Phase 5** | `feat/phase-5-security-admin` | Completed | Spring Security JWT, state machine, `/admin` triage, `scripts/dev.ps1` |
| **Phase 6** | `feat/phase-6-testing-polish` | Completed | Automated failure/integration tests & final interview docs |

### One-Command Local Launch (Phase 5)
```powershell
.\scripts\dev.ps1
```
Launches `ml-service` (`:8001`), Spring Boot (`:8080`), and Vite (`:5173`) in separate PowerShell windows. Sign in at `http://localhost:5173/admin` using `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `backend/.env` (seed created idempotently on startup with BCrypt; `JWT_SECRET` must be at least 32 bytes).

### Admin Endpoints (`ROLE_ADMIN` Bearer JWT)
- `POST /api/auth/login` — issue signed HS256 JWT
- `GET /api/auth/me` — current authenticated admin profile
- `PATCH /api/reports/{id}/status` — enforces `OPEN → VERIFIED → IN_PROGRESS → RESOLVED` / `REJECTED` (`409` on illegal transitions)
- `POST /api/reports/{id}/repair-photo` — magic-byte validated JPEG/PNG/WEBP upload
- `DELETE /api/reports/{id}` — deletes report row and stored images

---

## API Summary

| Layer | Method | Endpoint | Access |
| :--- | :--- | :--- | :--- |
| **Spring Boot** | `GET` | `/actuator/health` | Public (DB + `mlService` health) |
| **Spring Boot** | `POST` | `/api/detect?conf=` | Public (rate-limited per IP) |
| **Spring Boot** | `GET` | `/api/media/{bucket}/{key}` | Public (path-traversal guarded) |
| **Spring Boot** | `GET` | `/api/geocode/reverse?lat=&lon=` | Public (cached, timeout fallback) |
| **Spring Boot** | `GET` | `/api/reports/nearby?lat=&lon=&radiusM=` | Public (Haversine duplicate check) |
| **Spring Boot** | `POST` | `/api/reports` | Public (promotes staged detection) |
| **Spring Boot** | `GET` | `/api/reports` / `/api/reports/export` / `/api/reports/{id}` | Public |
| **Spring Boot** | `POST` | `/api/reports/{id}/upvote` | Public (atomic + deduplicated) |
| **Spring Boot** | `GET` | `/api/stats?days=30` | Public (PostgreSQL aggregations) |
| **Spring Boot** | `POST` | `/api/auth/login` | Public |
| **Spring Boot** | `GET` | `/api/auth/me` | Authenticated |
| **Spring Boot** | `PATCH` | `/api/reports/{id}/status` | `ROLE_ADMIN` |
| **Spring Boot** | `POST` | `/api/reports/{id}/repair-photo` | `ROLE_ADMIN` |
| **Spring Boot** | `DELETE` | `/api/reports/{id}` | `ROLE_ADMIN` |
| **FastAPI (Internal)** | `GET` | `/health` | Internal only |
| **FastAPI (Internal)** | `POST` | `/internal/detect` | `X-Internal-API-Key` |

---

## Automated Tests

```powershell
# Backend (JUnit 5, Mockito, MockRestServiceServer, MockMvc, PostgreSQL integration)
cd backend
.\mvnw.cmd test

# ML service (pytest unit + API + real best.pt smoke test, using your Python env)
pytest ml-service/tests -v

# Frontend (TypeScript, Vitest + React Testing Library, production build)
cd frontend
npm run typecheck
npm test
npm run build
```

---

## Interview & Architecture Highlights

- **Polyglot separation of concerns:** Spring Boot owns transactional state, PostgreSQL, Flyway migrations, security, and lifecycle rules; FastAPI is a stateless ML worker owning PyTorch/YOLOv8 inference—scalable independently later (e.g., GPU/ONNX nodes on AWS or GCP).
- **Resilience & observability:** Spring `RestClient` enforces explicit connect/read timeouts, maps timeouts (`504`) and outages (`503`) to RFC 7807 `ProblemDetail` responses, and propagates `X-Correlation-ID` via SLF4J `MDC` into FastAPI `contextvars` logs.
- **PostgreSQL-native correctness:** Sequence-backed `PH-YYYY-XXXX` report codes, partial geo index + Haversine nearby duplicate checks, unique `(report_id, client_token)` + atomic `upvotes = upvotes + 1`, `COUNT(*) FILTER (WHERE ...)` analytics, and `JSONB` preview staging with hourly `@Scheduled` TTL cleanup.
- **Security hardening:** Spring Security stateless HS256 JWT (`oauth2-resource-server` + Nimbus), BCrypt seeding from env vars, defense-in-depth `@PreAuthorize`, strict server-side status state machine (`409 Conflict` on illegal jumps), per-IP sliding-window rate limiting on `/api/detect` (`429` + `Retry-After`), magic-byte upload verification, path-traversal guards, CSV formula-injection neutralization, and EXIF auto-rotation + metadata stripping.
- **Explainable ML UX:** Two-step *Detect → Preview → Submit* prevents test-photo pollution; severity (`LOW`/`MEDIUM`/`HIGH`) is derived transparently from bounding-box coverage and count rather than uncalibrated depth estimates.

### Quick Start — `frontend` (Phase 4)
With `ml-service` (`:8001`) and `backend` (`:8080`) running:
```powershell
cd frontend
npm install
Copy-Item .env.example .env   # if not created yet
npm run dev
```
- App UI: `http://localhost:5173` (Detect `/`, Map `/map`, Reports `/reports`, Detail `/reports/:id`, Dashboard `/dashboard`)
- Typecheck & build: `npm run typecheck` and `npm run build`

### Quick Start — `backend` (Phase 3)
Ensure PostgreSQL database `pothole_tracker` exists and `backend/.env` matches your local credentials, then start `ml-service` first and run:
```powershell
cd backend
Copy-Item .env.example .env   # if not created yet
.\mvnw.cmd spring-boot:run
```
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health Check (DB + ML): `http://localhost:8080/actuator/health`
- Tip on Windows: prefer `ML_SERVICE_BASE_URL=http://127.0.0.1:8001` to avoid IPv6 `localhost` fallback delays.

### Quick Start — `ml-service` (Phase 2)
```powershell
cd ml-service
.\.venv\Scripts\python.exe -m pip install --index-url https://download.pytorch.org/whl/cpu torch torchvision
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
# Copy your trained .pt file into ml-service/models/best.pt (or update MODEL_PATH)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```
Run tests:
```powershell
.\ml-service\.venv\Scripts\python.exe -m pytest ml-service/tests -v
```

### Git Workflow
Every phase runs on its own feature branch created from `main`, is verified against its exit criteria, committed cleanly on that branch, merged back into `main` (`git merge --no-ff`), and the merged feature branch is deleted (`git branch -d <branch>`).
