package server

import (
	"context"
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"github.com/xos/banyumas-kota-tua/internal/handlers"
	"github.com/xos/banyumas-kota-tua/internal/middleware"
)

// New builds the root HTTP handler. A nil db enables health-only mode.
func New(db *sql.DB) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		status := http.StatusOK
		body := map[string]string{"status": "ok"}
		switch {
		case db == nil:
			status = http.StatusServiceUnavailable
			body["status"] = "starting"
		default:
			ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			defer cancel()
			if err := db.PingContext(ctx); err != nil {
				status = http.StatusServiceUnavailable
				body["status"] = "error"
			}
		}
		w.WriteHeader(status)
		_ = json.NewEncoder(w).Encode(body)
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
	for path, allow := range map[string]string{
		"/health":                         "GET",
		"/api/v1/poi":                     "GET",
		"/api/v1/poi/{identifier}":        "GET",
		"/api/v1/poi/{identifier}/narasi": "GET",
		"/api/v1/poi/{identifier}/like":   "PUT, DELETE",
		"/api/v1/kategori":                "GET",
		"/api/v1/rute":                    "GET",
		"/api/v1/rute/matrix":             "GET",
	} {
		mux.HandleFunc(path, methodNotAllowed(allow))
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

func methodNotAllowed(allow string) http.HandlerFunc {
	return func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Allow", allow)
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = json.NewEncoder(w).Encode(map[string]string{"message": "metode tidak diizinkan"})
	}
}
