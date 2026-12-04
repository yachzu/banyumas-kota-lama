-- ============================================================
-- Database Schema: Digital Toponymy Heritage Trail — MVP
-- Kota Lama Banyumas
-- Versi: 1.0 (MVP)
-- Database: PostgreSQL
-- Referensi: TTD.md Section 3 (Skema Data)
-- Status: Implemented — 4 tabel (kategori, poi, narasi, poi_like; CR-001).
-- Tidak ada tabel admin_user, activity_log, analytics_event,
-- poi_galeri, rute, maupun poi_like_count (rute wisata dihitung dinamis
-- client-side dari data POI; like_count/liked_by_me adalah turunan query).
--
-- Catatan: DDL ini adalah pendamping dokumentasi. SUMBER KEBENARAN skema
-- adalah `app/backend/migrations/0001_initial_schema.sql`, `0002_seed_poi.sql`,
-- `0003_poi_like.sql`, dan `0004_required_columns.sql`
-- (dijalankan lewat `go run ./cmd/migrate up`).
-- Seed contoh di bawah hanya ilustrasi — data aktual: 12 POI, 48 narasi.
-- ============================================================

CREATE TYPE bahasa_code AS ENUM ('id', 'en', 'cn', 'jp');

-- ============================================================
-- TABEL: kategori
-- ============================================================
CREATE TABLE kategori (
    id          SERIAL PRIMARY KEY,
    nama        VARCHAR(100) NOT NULL
);

COMMENT ON TABLE kategori IS 'Kategori POI, mis. Bangunan Bersejarah, Tempat Ibadah';

-- ============================================================
-- TABEL: poi (Point of Interest)
-- ============================================================
CREATE TABLE poi (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier      VARCHAR(150) NOT NULL UNIQUE, -- slug untuk URL & QR code, mis. 'pendopo-si-panji'
    nama            VARCHAR(255) NOT NULL,
    kategori_id     INTEGER NOT NULL REFERENCES kategori(id) ON DELETE RESTRICT,
    latitude        DECIMAL(9,6) NOT NULL,
    longitude       DECIMAL(9,6) NOT NULL,
    CONSTRAINT chk_poi_lat CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_poi_lng CHECK (longitude BETWEEN -180 AND 180),
    galeri_urls     TEXT[] DEFAULT '{}', -- path/URL gambar galeri (bagian dari static assets frontend)
    metadata        JSONB DEFAULT '{}',  -- data pendukung tambahan, fleksibel
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE poi IS 'Point of Interest (tempat warisan bersejarah) yang ditampilkan di peta';
COMMENT ON COLUMN poi.identifier IS 'Slug unik dipakai sebagai URL tujuan QR code fisik, mis. https://domain.id/poi/pendopo-si-panji';
COMMENT ON COLUMN poi.kategori_id IS 'FK ke kategori; Wajib; kategori tidak bisa dihapus selama masih dipakai POI';
COMMENT ON COLUMN poi.latitude IS 'Lintang (latitude) koordinat POI';
COMMENT ON COLUMN poi.longitude IS 'Bujur (longitude) koordinat POI';
COMMENT ON COLUMN poi.galeri_urls IS 'Array path/URL gambar galeri; file fisik dideploy bersama frontend, BUKAN di object storage terpisah';
COMMENT ON COLUMN poi.metadata IS 'JSON fleksibel untuk data pendukung tambahan POI';

CREATE INDEX idx_poi_kategori ON poi (kategori_id);

-- ============================================================
-- TABEL: narasi (konten multibahasa: id, en, cn, jp)
-- ============================================================
CREATE TABLE narasi (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    poi_id          UUID NOT NULL REFERENCES poi(id) ON DELETE CASCADE,
    bahasa          bahasa_code NOT NULL,
    teks_narasi     TEXT NOT NULL,
    audio_url       TEXT, -- path/URL audio guide, bagian dari static assets frontend

    CONSTRAINT uq_narasi_poi_bahasa UNIQUE (poi_id, bahasa)
);

COMMENT ON TABLE narasi IS 'Narasi multibahasa per POI; satu baris per bahasa (id/en/cn/jp)';

CREATE INDEX idx_narasi_poi_id ON narasi (poi_id);

-- ============================================================
-- TABEL: poi_like (CR-001 — like anonim per visitor, tanpa akun)
-- ============================================================
CREATE TABLE poi_like (
    poi_id      UUID        NOT NULL REFERENCES poi(id) ON DELETE CASCADE,
    visitor_id  TEXT        NOT NULL, -- UUID anonim dari header X-Visitor-Id
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (poi_id, visitor_id)
);

COMMENT ON TABLE poi_like IS 'Like anonim per POI per perangkat; seed 0003 berisi data fiktif development, bukan data UNSOED';

-- like_count dan liked_by_me TIDAK disimpan sebagai kolom. Keduanya dihitung
-- dalam query repository:
--   like_count  = COUNT(*) FROM poi_like WHERE poi_id = p.id
--   liked_by_me = EXISTS(SELECT 1 FROM poi_like WHERE poi_id = p.id
--                        AND visitor_id = $1)  -- $1 dari X-Visitor-Id
-- Tanpa header X-Visitor-Id, liked_by_me bernilai false.

-- ============================================================
-- TRIGGER: auto-update updated_at pada tabel poi
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_poi_updated_at
    BEFORE UPDATE ON poi
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- SEED DATA CONTOH (ilustrasi — bukan seed aktual; lihat migrasi 0002/0003)
-- ============================================================
INSERT INTO kategori (nama) VALUES
    ('Bangunan Bersejarah'),
    ('Tempat Ibadah'),
    ('Kawasan Bersejarah');

INSERT INTO poi (identifier, nama, kategori_id, latitude, longitude, galeri_urls) VALUES
    ('pendopo-si-panji', 'Pendopo Si Panji', 1, -7.437200, 109.289100,
     ARRAY['/assets/poi/pendopo-si-panji/1.jpg', '/assets/poi/pendopo-si-panji/2.jpg']),
    ('eks-karesidenan-banyumas', 'Eks Karesidenan Banyumas', 3, -7.437800, 109.289600,
     ARRAY['/assets/poi/eks-karesidenan/1.jpg']),
    ('gereja-katolik-st-yosep', 'Gereja Katolik St. Yosep', 2, -7.438200, 109.290000,
     ARRAY[]::TEXT[]);

INSERT INTO narasi (poi_id, bahasa, teks_narasi, audio_url)
SELECT id, 'id', 'Pendopo Si Panji merupakan pusat pemerintahan Karesidenan Banyumas pada masa kolonial Belanda, dibangun pada tahun 1866.', '/assets/audio/pendopo-si-panji/id.mp3'
FROM poi WHERE identifier = 'pendopo-si-panji';

INSERT INTO narasi (poi_id, bahasa, teks_narasi, audio_url)
SELECT id, 'en', '[Dummy] Pendopo Si Panji was the administrative center of Banyumas Residency during the Dutch colonial era, built in 1866.', '/assets/audio/pendopo-si-panji/en.mp3'
FROM poi WHERE identifier = 'pendopo-si-panji';

-- ============================================================
-- CONTOH QUERY: Ambil POI beserta narasi sesuai bahasa (dipakai API-003)
-- ============================================================
-- SELECT p.identifier, p.nama, n.teks_narasi, n.audio_url
-- FROM poi p
-- JOIN narasi n ON n.poi_id = p.id
-- WHERE p.identifier = 'pendopo-si-panji' AND n.bahasa = 'en';