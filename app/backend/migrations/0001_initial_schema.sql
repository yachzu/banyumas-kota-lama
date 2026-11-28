-- +goose Up
CREATE TYPE bahasa_code AS ENUM ('id', 'en', 'zh', 'ja');

CREATE TABLE kategori (
    id    SERIAL PRIMARY KEY,
    nama  VARCHAR(100) NOT NULL
);

CREATE TABLE poi (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier   VARCHAR(150) NOT NULL UNIQUE,
    nama         VARCHAR(255) NOT NULL,
    kategori_id  INTEGER REFERENCES kategori(id) ON DELETE SET NULL,
    latitude     DECIMAL(9,6),
    longitude    DECIMAL(9,6),
    galeri_urls  TEXT[] DEFAULT '{}',
    metadata     JSONB DEFAULT '{}',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_poi_lat CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_poi_lng CHECK (longitude BETWEEN -180 AND 180)
);

CREATE TABLE narasi (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poi_id       UUID NOT NULL REFERENCES poi(id) ON DELETE CASCADE,
    bahasa       bahasa_code NOT NULL,
    teks_narasi  TEXT,
    audio_url    TEXT,
    CONSTRAINT uq_narasi_poi_bahasa UNIQUE (poi_id, bahasa)
);

CREATE INDEX idx_poi_kategori ON poi (kategori_id);
CREATE INDEX idx_narasi_poi_id ON narasi (poi_id);

-- +goose StatementBegin
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
-- +goose StatementEnd

CREATE TRIGGER trg_poi_updated_at
    BEFORE UPDATE ON poi
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- +goose Down
DROP TRIGGER IF EXISTS trg_poi_updated_at ON poi;
DROP FUNCTION IF EXISTS set_updated_at();
DROP TABLE IF EXISTS narasi;
DROP TABLE IF EXISTS poi;
DROP TABLE IF EXISTS kategori;
DROP TYPE IF EXISTS bahasa_code;
