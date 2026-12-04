package server

import (
	"database/sql"
	"log"
	"net/http"
	"sync"
)

// NewLazy builds the root handler on first use. A failed database open is not
// cached: the next request retries. The first success is cached for the life
// of the process.
func NewLazy(open func() (*sql.DB, error)) http.Handler {
	fallback := New(nil)
	var mu sync.Mutex
	var handler http.Handler
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		if handler == nil {
			conn, err := open()
			if err != nil {
				log.Printf("database tidak tersedia, mencoba lagi: %v", err)
			} else {
				handler = New(conn)
			}
		}
		h := handler
		mu.Unlock()
		if h == nil {
			h = fallback
		}
		h.ServeHTTP(w, r)
	})
}
