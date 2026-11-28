-- ============================================================
-- Database Schema: Digital Toponymy Heritage Trail — MVP
-- Kota Lama Banyumas
-- Versi: 1.0 (MVP)
-- Database: PostgreSQL
-- Referensi: TTD.md Section 3 (Skema Data)
-- Catatan: Skema ini SEDERHANA secara sengaja — hanya 3 tabel.
-- Tidak ada tabel admin_user, activity_log, analytics_event,
-- poi_galeri, maupun rute (rute wisata dihitung dinamis
-- client-side dari data POI, tidak disimpan sebagai tabel).
--
-- Catatan: DDL ini menjadi acuan migration pertama
-- `app/backend/migrations/0001_initial_schema.sql`. Seed data contoh di
-- bawah hanya ilustrasi — data aktual masuk lewat migration terpisah.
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
    kategori_id     INTEGER REFERENCES kategori(id) ON DELETE SET NULL,
    latitude        DECIMAL(9,6),
    longitude       DECIMAL(9,6),
    CONSTRAINT chk_poi_lat CHECK (latitude BETWEEN -90 AND 90),
    CONSTRAINT chk_poi_lng CHECK (longitude BETWEEN -180 AND 180),
    galeri_urls     TEXT[] DEFAULT '{}', -- path/URL gambar galeri (bagian dari static assets frontend)
    metadata        JSONB DEFAULT '{}',  -- data pendukung tambahan, fleksibel
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE poi IS 'Point of Interest (tempat warisan bersejarah) yang ditampilkan di peta';
COMMENT ON COLUMN poi.identifier IS 'Slug unik dipakai sebagai URL tujuan QR code fisik, mis. https://domain.id/poi/pendopo-si-panji';
COMMENT ON COLUMN poi.kategori_id IS 'FK ke kategori; NULL jika kategori dihapus';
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
    teks_narasi     TEXT,
    audio_url       TEXT, -- path/URL audio guide, bagian dari static assets frontend

    CONSTRAINT uq_narasi_poi_bahasa UNIQUE (poi_id, bahasa)
);

COMMENT ON TABLE narasi IS 'Narasi multibahasa per POI; satu baris per bahasa (id/en/cn/jp)';

CREATE INDEX idx_narasi_poi_id ON narasi (poi_id);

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
-- SEED DATA CONTOH (untuk development — ganti dengan data final UNSOED)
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