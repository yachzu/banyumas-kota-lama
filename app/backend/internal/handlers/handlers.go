package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

	"github.com/xos/banyumas-kota-tua/internal/matrix"
	"github.com/xos/banyumas-kota-tua/internal/repositories"
	"github.com/xos/banyumas-kota-tua/internal/route"
)

var validLanguages = map[string]bool{"id": true, "en": true, "cn": true, "jp": true}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"message": message})
}

func envelope(data any, total int) map[string]any {
	return map[string]any{"data": data, "meta": map[string]int{"total": total}}
}

func guard(w http.ResponseWriter, db *sql.DB) bool {
	if db == nil {
		writeError(w, http.StatusServiceUnavailable, "database tidak tersedia")
		return false
	}
	return true
}

// ListPOI handles GET /api/v1/poi.
func ListPOI(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !guard(w, db) {
			return
		}
		var kategoriID int
		if raw := r.URL.Query().Get("kategori_id"); raw != "" {
			var err error
			kategoriID, err = strconv.Atoi(raw)
			if err != nil || kategoriID < 1 {
				writeError(w, http.StatusBadRequest, "kategori_id tidak valid")
				return
			}
		}
		pois, err := repositories.ListPOI(r.Context(), db, kategoriID, r.Header.Get("X-Visitor-Id"))
		if err != nil {
			writeError(w, http.StatusInternalServerError, "gagal mengambil data POI")
			return
		}
		writeJSON(w, http.StatusOK, envelope(pois, len(pois)))
	}
}

// GetPOI handles GET /api/v1/poi/{identifier}.
func GetPOI(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !guard(w, db) {
			return
		}
		identifier := r.PathValue("identifier")
		if identifier == "" {
			writeError(w, http.StatusBadRequest, "identifier wajib diisi")
			return
		}
		poi, err := repositories.GetPOI(r.Context(), db, identifier, r.Header.Get("X-Visitor-Id"))
		if errors.Is(err, repositories.ErrNotFound) {
			writeError(w, http.StatusNotFound, "POI tidak ditemukan")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "gagal mengambil POI")
			return
		}
		writeJSON(w, http.StatusOK, envelope(poi, 1))
	}
}

// SetLike handles PUT/DELETE /api/v1/poi/{identifier}/like.
func SetLike(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		identifier := r.PathValue("identifier")
		if identifier == "" {
			writeError(w, http.StatusBadRequest, "identifier wajib diisi")
			return
		}
		visitorID := r.Header.Get("X-Visitor-Id")
		if !repositories.ValidateVisitorID(visitorID) {
			writeError(w, http.StatusBadRequest, "X-Visitor-Id tidak valid")
			return
		}
		if !guard(w, db) {
			return
		}
		result, err := repositories.SetLike(r.Context(), db, identifier, visitorID, r.Method == http.MethodPut)
		if errors.Is(err, repositories.ErrNotFound) {
			writeError(w, http.StatusNotFound, "POI tidak ditemukan")
			return
		}
		if errors.Is(err, repositories.ErrInvalidVisitor) {
			writeError(w, http.StatusBadRequest, "X-Visitor-Id tidak valid")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "gagal menyimpan like")
			return
		}
		writeJSON(w, http.StatusOK, envelope(result, 1))
	}
}

// GetNarasi handles GET /api/v1/poi/{identifier}/narasi?lang=.
func GetNarasi(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !guard(w, db) {
			return
		}
		identifier := r.PathValue("identifier")
		if identifier == "" {
			writeError(w, http.StatusBadRequest, "identifier wajib diisi")
			return
		}
		bahasa := r.URL.Query().Get("lang")
		if bahasa == "" {
			bahasa = "id"
		}
		if !validLanguages[bahasa] {
			writeError(w, http.StatusBadRequest, "bahasa tidak dikenal")
			return
		}
		narasi, err := repositories.GetNarasi(r.Context(), db, identifier, bahasa)
		if errors.Is(err, repositories.ErrNotFound) {
			writeError(w, http.StatusNotFound, "narasi tidak ditemukan")
			return
		}
		if err != nil {
			writeError(w, http.StatusInternalServerError, "gagal mengambil narasi")
			return
		}
		writeJSON(w, http.StatusOK, narasi)
	}
}

// ListKategori handles GET /api/v1/kategori.
func ListKategori(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !guard(w, db) {
			return
		}
		kategori, err := repositories.ListKategori(r.Context(), db)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "gagal mengambil kategori")
			return
		}
		writeJSON(w, http.StatusOK, envelope(kategori, len(kategori)))
	}
}

// GetWalkMatrix handles GET /api/v1/rute/matrix?origin=lat,lng.
func GetWalkMatrix(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		origin, err := parseOrigin(r.URL.Query().Get("origin"))
		if err != nil {
			writeError(w, http.StatusBadRequest, "parameter origin tidak valid")
			return
		}
		if origin == nil {
			writeError(w, http.StatusBadRequest, "parameter origin wajib diisi")
			return
		}
		if !guard(w, db) {
			return
		}
		result, err := matrix.Build(r.Context(), db, origin)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "matriks tidak tersedia")
			return
		}
		writeJSON(w, http.StatusOK, envelope(result, len(result.POIs)))
	}
}

func parseRouteIDs(raw string) ([]string, error) {
	parts := strings.Split(raw, ",")
	ids := make([]string, 0, len(parts))
	seen := make(map[string]bool, len(parts))
	for _, part := range parts {
		id := strings.TrimSpace(part)
		if id == "" || seen[id] {
			return nil, errors.New("identifier kosong atau duplikat")
		}
		seen[id] = true
		ids = append(ids, id)
	}
	return ids, nil
}

// GetRute handles GET /api/v1/rute?poi=a,b,c.
func GetRute(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw := r.URL.Query().Get("poi")
		if raw == "" {
			writeError(w, http.StatusBadRequest, "parameter poi wajib diisi")
			return
		}
		origin, err := parseOrigin(r.URL.Query().Get("origin"))
		if err != nil {
			writeError(w, http.StatusBadRequest, "parameter origin tidak valid")
			return
		}
		ids, err := parseRouteIDs(raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, "identifier kosong atau duplikat")
			return
		}
		minIDs := 2
		if origin != nil {
			minIDs = 1
		}
		if len(ids) < minIDs || len(ids) > 10 {
			writeError(w, http.StatusBadRequest, "jumlah POI tidak sesuai")
			return
		}
		if !guard(w, db) {
			return
		}
		rute, err := route.Build(r.Context(), db, ids, origin)
		if err != nil {
			if errors.Is(err, repositories.ErrNotFound) {
				writeError(w, http.StatusNotFound, "POI tidak ditemukan")
				return
			}
			writeError(w, http.StatusInternalServerError, "rute tidak tersedia")
			return
		}
		writeJSON(w, http.StatusOK, envelope(rute, 1))
	}
}
