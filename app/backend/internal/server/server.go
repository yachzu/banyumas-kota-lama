package server

import (
	"database/sql"
	"encoding/json"
	"net/http"

	"github.com/xos/banyumas-kota-tua/internal/handlers"
	"github.com/xos/banyumas-kota-tua/internal/middleware"
)

// New builds the root HTTP handler. A nil db enables health-only mode.
func New(db *sql.DB) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /api/v1/poi", handlers.ListPOI(db))
	mux.HandleFunc("GET /api/v1/poi/{identifier}", handlers.GetPOI(db))
	mux.HandleFunc("GET /api/v1/poi/{identifier}/narasi", handlers.GetNarasi(db))
	mux.HandleFunc("PUT /api/v1/poi/{identifier}/like", handlers.SetLike(db))
	mux.HandleFunc("DELETE /api/v1/poi/{identifier}/like", handlers.SetLike(db))
	mux.HandleFunc("GET /api/v1/kategori", handlers.ListKategori(db))
	mux.HandleFunc("GET /api/v1/rute", handlers.GetRute(db))
	mux.HandleFunc("GET /api/v1/rute/matrix", handlers.GetWalkMatrix(db))

	// ServeMux answers unknown paths/methods with plain text; keep the JSON
	// error contract by registering method-less fallbacks. Method-specific
	// patterns above still win.
	mux.HandleFunc("/", jsonError(http.StatusNotFound))
	for _, path := range []string{
		"/health",
		"/api/v1/poi",
		"/api/v1/poi/{identifier}",
		"/api/v1/poi/{identifier}/narasi",
		"/api/v1/poi/{identifier}/like",
		"/api/v1/kategori",
		"/api/v1/rute",
		"/api/v1/rute/matrix",
	} {
		mux.HandleFunc(path, jsonError(http.StatusMethodNotAllowed))
	}
	return middleware.Wrap(mux)
}

func jsonError(code int) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(code)
		_ = json.NewEncoder(w).Encode(map[string]string{"message": http.StatusText(code)})
	}
}
