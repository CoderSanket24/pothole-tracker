-- Database schema for Pothole Detection & Alert Notification system

-- Drop tables if they exist
DROP TABLE IF EXISTS reports CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- Create Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL, -- Storing hashed passwords
    role VARCHAR(20) NOT NULL CHECK (role IN ('citizen', 'mnc', 'corporator')),
    phone VARCHAR(20),
    area VARCHAR(100), -- Used to filter reports for corporators (e.g. 'hadapsar', 'kondhwa')
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Reports table
CREATE TABLE reports (
    id SERIAL PRIMARY KEY,
    reporter_name VARCHAR(100) NOT NULL,
    reporter_phone VARCHAR(20) NOT NULL,
    location_text VARCHAR(255),
    landmark VARCHAR(255),
    severity VARCHAR(20) DEFAULT 'Low' CHECK (severity IN ('Low', 'Medium', 'High')),
    status VARCHAR(20) DEFAULT 'Pending Review' CHECK (status IN ('Pending Review', 'Verified', 'Resolved')),
    image_url VARCHAR(255),
    annotated_image_url VARCHAR(255),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    address TEXT,
    area_name VARCHAR(100), -- Locality/suburb reverse geocoded (e.g. 'hadapsar', 'kondhwa')
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notified BOOLEAN DEFAULT FALSE
);

-- Seed authority users (password hashes are generated using bcrypt on 'mnc@123' and 'cp@123')
-- For local testing convenience, we will also verify these in code or seed them
-- Password hashes generated for password 'password123':
-- mnc: $2b$10$wO082C5U15p.m3FvjH3Veu/jN8r/P23dPhQOAgdKscX.yKvxnS13u
-- cp: $2b$10$wO082C5U15p.m3FvjH3Veu/jN8r/P23dPhQOAgdKscX.yKvxnS13u

INSERT INTO users (username, password_hash, role, phone, area) VALUES
('mnc', '$2b$10$wO082C5U15p.m3FvjH3Veu/jN8r/P23dPhQOAgdKscX.yKvxnS13u', 'mnc', NULL, NULL),
('hadapsar_corp', '$2b$10$wO082C5U15p.m3FvjH3Veu/jN8r/P23dPhQOAgdKscX.yKvxnS13u', 'corporator', '9876543210', 'hadapsar'),
('kondhwa_corp', '$2b$10$wO082C5U15p.m3FvjH3Veu/jN8r/P23dPhQOAgdKscX.yKvxnS13u', 'corporator', '9167013874', 'kondhwa');
