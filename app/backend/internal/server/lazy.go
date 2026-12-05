package server

import (
	"database/sql"
	"log"
	"net/http"
	"sync"
)

// NewLazy builds the root handler on first use. A failed database open is not
// cached: a later request retries. While an open is in progress, other
// requests get the health-only handler instead of queueing behind it.
func NewLazy(open func() (*sql.DB, error)) http.Handler {
	fallback := New(nil)
	var mu sync.Mutex
	var handler http.Handler
	var opening bool

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mu.Lock()
		if handler != nil {
			h := handler
			mu.Unlock()
			h.ServeHTTP(w, r)
			return
		}
		if opening {
			mu.Unlock()
			fallback.ServeHTTP(w, r)
			return
		}
		opening = true
		mu.Unlock()

		// Do not leave "opening" stuck if open panics.
		defer func() {
			if p := recover(); p != nil {
				mu.Lock()
				opening = false
				mu.Unlock()
				panic(p)
			}
		}()

		conn, err := open()

		mu.Lock()
		if err != nil {
			log.Printf("database tidak tersedia, mencoba lagi: %v", err)
		} else {
			handler = New(conn)
		}
		opening = false
		h := handler
		mu.Unlock()

		if h == nil {
			h = fallback
		}
		h.ServeHTTP(w, r)
	})
}
