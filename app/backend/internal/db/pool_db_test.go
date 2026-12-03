package db

import "testing"

func TestOpenConfiguresPool(t *testing.T) {
	conn, _, err := Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	if got := conn.Stats().MaxOpenConnections; got <= 0 {
		t.Fatalf("MaxOpenConnections = %d, want a bounded pool", got)
	}
}
