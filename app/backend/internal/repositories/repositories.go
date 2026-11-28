package repositories

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"

	"github.com/lib/pq"
	"github.com/xos/banyumas-kota-tua/internal/models"
)

var ErrNotFound = errors.New("not found")

// ListPOI returns all POIs, optionally filtered by category id.
func ListPOI(ctx context.Context, db *sql.DB, kategoriID int) ([]models.POI, error) {
	query := `SELECT p.id::text, p.identifier, p.nama, k.id, k.nama,
	             p.latitude, p.longitude, p.galeri_urls, p.metadata
	          FROM poi p LEFT JOIN kategori k ON k.id = p.kategori_id`
	var rows *sql.Rows
	var err error
	if kategoriID > 0 {
		rows, err = db.QueryContext(ctx, query+` WHERE p.kategori_id = $1 ORDER BY p.nama`, kategoriID)
	} else {
		rows, err = db.QueryContext(ctx, query+` ORDER BY p.nama`)
	}
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []models.POI{}
	for rows.Next() {
		var p models.POI
		var metadata []byte
		if err := rows.Scan(&p.ID, &p.Identifier, &p.Nama, &p.Kategori.ID, &p.Kategori.Nama,
			&p.Latitude, &p.Longitude, pq.Array(&p.GaleriURLs), &metadata); err != nil {
			return nil, err
		}
		if len(metadata) > 0 {
			_ = json.Unmarshal(metadata, &p.Metadata)
		}
		out = append(out, p)
	}
	return out, rows.Err()
}

// GetPOI returns one POI by identifier.
func GetPOI(ctx context.Context, db *sql.DB, identifier string) (models.POI, error) {
	var p models.POI
	var metadata []byte
	err := db.QueryRowContext(ctx, `SELECT p.id::text, p.identifier, p.nama, k.id, k.nama,
		p.latitude, p.longitude, p.galeri_urls, p.metadata
		FROM poi p LEFT JOIN kategori k ON k.id = p.kategori_id
		WHERE p.identifier = $1`, identifier).Scan(&p.ID, &p.Identifier, &p.Nama, &p.Kategori.ID,
		&p.Kategori.Nama, &p.Latitude, &p.Longitude, pq.Array(&p.GaleriURLs), &metadata)
	if errors.Is(err, sql.ErrNoRows) {
		return models.POI{}, ErrNotFound
	}
	if err != nil {
		return models.POI{}, err
	}
	if len(metadata) > 0 {
		_ = json.Unmarshal(metadata, &p.Metadata)
	}
	return p, nil
}

// GetNarasi returns the narration for the requested language, falling back to en then id.
func GetNarasi(ctx context.Context, db *sql.DB, identifier, bahasa string) (models.Narasi, error) {
	var n models.Narasi
	err := db.QueryRowContext(ctx, `SELECT p.identifier, n.bahasa, n.teks_narasi, COALESCE(n.audio_url, '')
		FROM poi p JOIN narasi n ON n.poi_id = p.id
		WHERE p.identifier = $1
		ORDER BY CASE n.bahasa WHEN $2 THEN 0 WHEN 'en' THEN 1 WHEN 'id' THEN 2 ELSE 3 END
		LIMIT 1`, identifier, bahasa).Scan(&n.POIIdentifier, &n.Bahasa, &n.TeksNarasi, &n.AudioURL)
	if errors.Is(err, sql.ErrNoRows) {
		return models.Narasi{}, ErrNotFound
	}
	return n, err
}

// ListKategori returns all categories.
func ListKategori(ctx context.Context, db *sql.DB) ([]models.Kategori, error) {
	rows, err := db.QueryContext(ctx, `SELECT id, nama FROM kategori ORDER BY id`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Kategori{}
	for rows.Next() {
		var k models.Kategori
		if err := rows.Scan(&k.ID, &k.Nama); err != nil {
			return nil, err
		}
		out = append(out, k)
	}
	return out, rows.Err()
}

// Positions resolves identifiers to coordinates for routing.
func Positions(ctx context.Context, db *sql.DB, identifiers []string) ([]models.Position, error) {
	rows, err := db.QueryContext(ctx, `SELECT identifier, latitude, longitude FROM poi
		WHERE identifier = ANY($1)`, pq.Array(identifiers))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []models.Position{}
	for rows.Next() {
		var p models.Position
		if err := rows.Scan(&p.Identifier, &p.Latitude, &p.Longitude); err != nil {
			return nil, err
		}
		out = append(out, p)
	}
	return out, rows.Err()
}
