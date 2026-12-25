-- =============================================================================
-- V1: Initial Pothole Tracker Schema (PostgreSQL 18+)
-- =============================================================================

CREATE SEQUENCE IF NOT EXISTS report_code_seq START 1 INCREMENT 1;

CREATE TABLE users (
    id            UUID PRIMARY KEY,
    username      VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role          VARCHAR(30)  NOT NULL CHECK (role IN ('ADMIN')),
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE reports (
    id                  UUID PRIMARY KEY,
    code                VARCHAR(32)      NOT NULL UNIQUE,
    title               VARCHAR(160),
    description         TEXT,
    landmark            VARCHAR(255),
    severity            VARCHAR(16)      NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    severity_score      DOUBLE PRECISION NOT NULL CHECK (severity_score >= 0 AND severity_score <= 100),
    pothole_count       INTEGER          NOT NULL CHECK (pothole_count >= 0),
    max_confidence      DOUBLE PRECISION NOT NULL CHECK (max_confidence >= 0 AND max_confidence <= 1),
    status              VARCHAR(24)      NOT NULL CHECK (status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
    latitude            DOUBLE PRECISION CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
    longitude           DOUBLE PRECISION CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
    address             TEXT,
    area_name           VARCHAR(120),
    original_image_key  VARCHAR(255)     NOT NULL,
    annotated_image_key VARCHAR(255)     NOT NULL,
    repaired_image_key  VARCHAR(255),
    model_name          VARCHAR(120)     NOT NULL,
    conf_threshold      DOUBLE PRECISION NOT NULL CHECK (conf_threshold >= 0.05 AND conf_threshold <= 0.95),
    inference_ms        DOUBLE PRECISION NOT NULL CHECK (inference_ms >= 0),
    upvotes             INTEGER          NOT NULL DEFAULT 0 CHECK (upvotes >= 0),
    created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW(),
    resolved_at         TIMESTAMPTZ,
    CONSTRAINT chk_reports_lat_lon_pair CHECK ((latitude IS NULL) = (longitude IS NULL))
);

CREATE TABLE detections (
    id         BIGSERIAL PRIMARY KEY,
    report_id  UUID             NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    class_name VARCHAR(64)      NOT NULL,
    confidence DOUBLE PRECISION NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    x1         DOUBLE PRECISION NOT NULL CHECK (x1 >= 0),
    y1         DOUBLE PRECISION NOT NULL CHECK (y1 >= 0),
    x2         DOUBLE PRECISION NOT NULL CHECK (x2 >= 0),
    y2         DOUBLE PRECISION NOT NULL CHECK (y2 >= 0),
    area_ratio DOUBLE PRECISION NOT NULL CHECK (area_ratio >= 0 AND area_ratio <= 1)
);

CREATE TABLE report_status_history (
    id          BIGSERIAL PRIMARY KEY,
    report_id   UUID        NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    from_status VARCHAR(24) CHECK (from_status IS NULL OR from_status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
    to_status   VARCHAR(24) NOT NULL CHECK (to_status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED')),
    note        TEXT,
    updated_by  UUID REFERENCES users (id) ON DELETE SET NULL,
    changed_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE report_upvotes (
    id           BIGSERIAL PRIMARY KEY,
    report_id    UUID         NOT NULL REFERENCES reports (id) ON DELETE CASCADE,
    client_token VARCHAR(128) NOT NULL,
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_report_upvotes_report_client UNIQUE (report_id, client_token)
);

CREATE TABLE staged_detections (
    id                  UUID PRIMARY KEY,
    original_image_key  VARCHAR(255)     NOT NULL,
    annotated_image_key VARCHAR(255)     NOT NULL,
    detections_json     JSONB            NOT NULL,
    severity            VARCHAR(16)      NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH')),
    severity_score      DOUBLE PRECISION NOT NULL CHECK (severity_score >= 0 AND severity_score <= 100),
    pothole_count       INTEGER          NOT NULL CHECK (pothole_count >= 0),
    max_confidence      DOUBLE PRECISION NOT NULL CHECK (max_confidence >= 0 AND max_confidence <= 1),
    model_name          VARCHAR(120)     NOT NULL,
    conf_threshold      DOUBLE PRECISION NOT NULL,
    inference_ms        DOUBLE PRECISION NOT NULL,
    image_width         INTEGER          NOT NULL CHECK (image_width > 0),
    image_height        INTEGER          NOT NULL CHECK (image_height > 0),
    exif_latitude       DOUBLE PRECISION,
    exif_longitude      DOUBLE PRECISION,
    expires_at          TIMESTAMPTZ      NOT NULL,
    created_at          TIMESTAMPTZ      NOT NULL DEFAULT NOW()
);

-- Indexes tuned for tracker filtering, map viewport / Haversine lookups, and analytics
CREATE INDEX idx_reports_status_severity_created ON reports (status, severity, created_at DESC);
CREATE INDEX idx_reports_created_at_desc ON reports (created_at DESC);
CREATE INDEX idx_reports_area_name ON reports (area_name) WHERE area_name IS NOT NULL;
CREATE INDEX idx_reports_active_geo ON reports (latitude, longitude)
    WHERE status IN ('OPEN', 'VERIFIED', 'IN_PROGRESS')
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL;
CREATE INDEX idx_detections_report_id ON detections (report_id);
CREATE INDEX idx_status_history_report_id ON report_status_history (report_id, changed_at ASC);
CREATE INDEX idx_staged_detections_expires_at ON staged_detections (expires_at);
