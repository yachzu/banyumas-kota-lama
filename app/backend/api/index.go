package api

import (
	"database/sql"
	"net/http"

	"github.com/xos/banyumas-kota-lama/pkg/db"
	"github.com/xos/banyumas-kota-lama/pkg/server"
)

var handler = server.NewLazy(func() (*sql.DB, error) {
	conn, _, err := db.Open()
	return conn, err
})

// Handler is the Vercel serverless entrypoint. A net/http handler is used as-is.
func Handler(w http.ResponseWriter, r *http.Request) {
	handler.ServeHTTP(w, r)
}
