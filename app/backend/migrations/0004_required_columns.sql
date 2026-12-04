-- +goose Up
-- Kolom yang selalu dipakai kode sebagai nilai non-null.
ALTER TABLE poi ALTER COLUMN kategori_id SET NOT NULL;
ALTER TABLE poi ALTER COLUMN latitude SET NOT NULL;
ALTER TABLE poi ALTER COLUMN longitude SET NOT NULL;
ALTER TABLE narasi ALTER COLUMN teks_narasi SET NOT NULL;

-- Kategori yang masih dipakai POI tidak boleh dihapus (bukan SET NULL lagi).
ALTER TABLE poi DROP CONSTRAINT poi_kategori_id_fkey;
ALTER TABLE poi ADD CONSTRAINT poi_kategori_id_fkey
    FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE RESTRICT;

-- +goose Down
ALTER TABLE poi DROP CONSTRAINT poi_kategori_id_fkey;
ALTER TABLE poi ADD CONSTRAINT poi_kategori_id_fkey
    FOREIGN KEY (kategori_id) REFERENCES kategori(id) ON DELETE SET NULL;

ALTER TABLE poi ALTER COLUMN kategori_id DROP NOT NULL;
ALTER TABLE poi ALTER COLUMN latitude DROP NOT NULL;
ALTER TABLE poi ALTER COLUMN longitude DROP NOT NULL;
ALTER TABLE narasi ALTER COLUMN teks_narasi DROP NOT NULL;
