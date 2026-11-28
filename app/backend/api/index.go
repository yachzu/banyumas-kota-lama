package api

import (
	"log"
	"net/http"
	"sync"

	"github.com/xos/banyumas-kota-tua/internal/db"
	"github.com/xos/banyumas-kota-tua/internal/server"
)

var (
	once    sync.Once
	handler http.Handler
)

// Handler is the Vercel serverless entrypoint. A net/http handler is used as-is.
func Handler(w http.ResponseWriter, r *http.Request) {
	once.Do(func() {
		conn, _, err := db.Open()
		if err != nil {
			log.Printf("database tidak tersedia, mode health-only: %v", err)
		}
		handler = server.New(conn)
	})
	handler.ServeHTTP(w, r)
}
