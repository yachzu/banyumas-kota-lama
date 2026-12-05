package repositories

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"regexp"

	"github.com/lib/pq"
	"github.com/xos/banyumas-kota-tua/internal/models"
)

var (
	ErrNotFound       = errors.New("not found")
	ErrInvalidVisitor = errors.New("visitor tidak valid")
)

var visitorPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9-]{7,63}$`)

// ValidateVisitorID accepts anonymous UUIDs and the seeded development ids.
func ValidateVisitorID(visitorID string) bool {
	return visitorPattern.MatchString(visitorID)
}

// ListPOI returns all POIs, optionally filtered by category id.
func ListPOI(ctx context.Context, db *sql.DB, kategoriID int, visitorID string) ([]models.POI, error) {
	query := `SELECT p.id::text, p.identifier, p.nama, k.id, k.nama,
	             p.latitude, p.longitude, p.galeri_urls, p.metadata,
	             COALESCE(l.like_count, 0),
	             EXISTS (SELECT 1 FROM poi_like pl WHERE pl.poi_id = p.id AND pl.visitor_id = $1)
	          FROM poi p
	          LEFT JOIN kategori k ON k.id = p.kategori_id
	          LEFT JOIN (SELECT poi_id, count(*) AS like_count FROM poi_like GROUP BY poi_id) l ON l.poi_id = p.id`
	var rows *sql.Rows
	var err error
	if kategoriID > 0 {
		rows, err = db.QueryContext(ctx, query+` WHERE p.kategori_id = $2 ORDER BY p.nama`, visitorID, kategoriID)
	} else {
		rows, err = db.QueryContext(ctx, query+` ORDER BY p.nama`, visitorID)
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
			&p.Latitude, &p.Longitude, pq.Array(&p.GaleriURLs), &metadata,
			&p.LikeCount, &p.LikedByMe); err != nil {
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
func GetPOI(ctx context.Context, db *sql.DB, identifier, visitorID string) (models.POI, error) {
	var p models.POI
	var metadata []byte
	err := db.QueryRowContext(ctx, `SELECT p.id::text, p.identifier, p.nama, k.id, k.nama,
		p.latitude, p.longitude, p.galeri_urls, p.metadata,
		(SELECT count(*) FROM poi_like pl WHERE pl.poi_id = p.id),
		EXISTS (SELECT 1 FROM poi_like pl WHERE pl.poi_id = p.id AND pl.visitor_id = $2)
		FROM poi p LEFT JOIN kategori k ON k.id = p.kategori_id
		WHERE p.identifier = $1`, identifier, visitorID).Scan(&p.ID, &p.Identifier, &p.Nama, &p.Kategori.ID,
		&p.Kategori.Nama, &p.Latitude, &p.Longitude, pq.Array(&p.GaleriURLs), &metadata,
		&p.LikeCount, &p.LikedByMe)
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

// SetLike adds or removes a visitor's like and returns the refreshed count.
func SetLike(ctx context.Context, db *sql.DB, identifier, visitorID string, liked bool) (models.LikeResult, error) {
	if !ValidateVisitorID(visitorID) {
		return models.LikeResult{}, ErrInvalidVisitor
	}
	tx, err := db.BeginTx(ctx, nil)
	if err != nil {
		return models.LikeResult{}, err
	}
	defer func() { _ = tx.Rollback() }()

	var poiID string
	err = tx.QueryRowContext(ctx, `SELECT id::text FROM poi WHERE identifier = $1`, identifier).Scan(&poiID)
	if errors.Is(err, sql.ErrNoRows) {
		return models.LikeResult{}, ErrNotFound
	}
	if err != nil {
		return models.LikeResult{}, err
	}

	if liked {
		_, err = tx.ExecContext(ctx, `INSERT INTO poi_like (poi_id, visitor_id) VALUES ($1, $2)
			ON CONFLICT (poi_id, visitor_id) DO NOTHING`, poiID, visitorID)
	} else {
		_, err = tx.ExecContext(ctx, `DELETE FROM poi_like WHERE poi_id = $1 AND visitor_id = $2`, poiID, visitorID)
	}
	if err != nil {
		return models.LikeResult{}, err
	}

	// Read the authoritative state after the mutation, inside the same tx.
	var count int
	var likedNow bool
	err = tx.QueryRowContext(ctx, `SELECT count(*), EXISTS(
		SELECT 1 FROM poi_like WHERE poi_id = $1 AND visitor_id = $2)
		FROM poi_like WHERE poi_id = $1`, poiID, visitorID).Scan(&count, &likedNow)
	if err != nil {
		return models.LikeResult{}, err
	}
	if err := tx.Commit(); err != nil {
		return models.LikeResult{}, err
	}
	return models.LikeResult{Liked: likedNow, LikeCount: count}, nil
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
	rows, err := db.QueryContext(ctx, `SELECT p.identifier, p.latitude, p.longitude
		FROM unnest($1::text[]) WITH ORDINALITY AS ids(identifier, ord)
		JOIN poi p ON p.identifier = ids.identifier
		ORDER BY ids.ord`, pq.Array(identifiers))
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
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if len(out) != len(identifiers) {
		return nil, ErrNotFound
	}
	return out, nil
}
