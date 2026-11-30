package handlers

import (
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"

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
		pois, err := repositories.ListPOI(r.Context(), db, kategoriID, "")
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
		poi, err := repositories.GetPOI(r.Context(), db, identifier, "")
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

// GetRute handles GET /api/v1/rute?poi=a,b,c.
func GetRute(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !guard(w, db) {
			return
		}
		raw := r.URL.Query().Get("poi")
		if raw == "" {
			writeError(w, http.StatusBadRequest, "parameter poi wajib diisi")
			return
		}
		ids := strings.Split(raw, ",")
		if len(ids) < 2 || len(ids) > 10 {
			writeError(w, http.StatusBadRequest, "jumlah POI harus 2-10")
			return
		}
		seen := map[string]bool{}
		for _, id := range ids {
			id = strings.TrimSpace(id)
			if id == "" || seen[id] {
				writeError(w, http.StatusBadRequest, "identifier kosong atau duplikat")
				return
			}
			seen[id] = true
		}
		rute, err := route.Build(r.Context(), db, ids)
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
