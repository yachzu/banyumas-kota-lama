package api

import (
	"net/http"

	"github.com/xos/banyumas-kota-tua/internal/server"
)

// Handler is the Vercel serverless entrypoint. A net/http handler is used as-is.
var handler = server.New()

func Handler(w http.ResponseWriter, r *http.Request) {
	handler.ServeHTTP(w, r)
}
