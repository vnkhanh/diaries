-- Ngân Hà Nhật Ký (Cosmic Diary) PostgreSQL Schema

CREATE TABLE IF NOT EXISTS diaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    mood VARCHAR(32) NOT NULL DEFAULT 'peaceful',
    tags TEXT[] NOT NULL DEFAULT '{}',
    nebula_type VARCHAR(32) NOT NULL DEFAULT 'spiral',
    color_primary VARCHAR(16) NOT NULL DEFAULT '#60a5fa',
    color_secondary VARCHAR(16) NOT NULL DEFAULT '#a855f7',
    orbit_radius DOUBLE PRECISION NOT NULL,
    orbit_speed DOUBLE PRECISION NOT NULL,
    orbit_angle DOUBLE PRECISION NOT NULL,
    orbit_inclination DOUBLE PRECISION NOT NULL DEFAULT 0.35,
    size DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
    entry_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diaries_entry_date ON diaries (entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_diaries_mood ON diaries (mood);
CREATE INDEX IF NOT EXISTS idx_diaries_favorite ON diaries (is_favorite);
