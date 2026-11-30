-- +goose Up
-- Data like fiktif untuk development, BUKAN data lapangan UNSOED.
-- Jumlah sengaja dibuat bertingkat agar 5 teratas tidak bergantung pada selisih kecil.
CREATE TABLE poi_like (
    poi_id     UUID        NOT NULL REFERENCES poi(id) ON DELETE CASCADE,
    visitor_id TEXT        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (poi_id, visitor_id)
);

CREATE INDEX poi_like_poi_id_idx ON poi_like (poi_id);

WITH counts(identifier, n) AS (
    VALUES
        ('kota-lama-banyumas', 148),
        ('klenteng-boen-tek-bio', 121),
        ('bale-adipati-mrapat', 96),
        ('masjid-agung-nur-sulaiman', 74),
        ('museum-wayang-sendang-mas', 58),
        ('sumur-mas', 41),
        ('kawasan-mruyung-dan-pecinan', 33),
        ('rumah-lengger', 27),
        ('taman-sari', 19),
        ('roti-mruyung-guesthouse-cafe', 15),
        ('kumala-coffee-eatery-store', 11),
        ('foto-sewa-baju-adat-banyumas', 6)
)
INSERT INTO poi_like (poi_id, visitor_id)
SELECT p.id, 'seed-' || lpad(s::text, 4, '0')
FROM counts c
JOIN poi p ON p.identifier = c.identifier
CROSS JOIN generate_series(1, c.n) AS s
ON CONFLICT DO NOTHING;

-- +goose Down
DROP TABLE poi_like;
