package repositories

import (
	"context"
	"errors"
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/db"
)

func TestPositionsMissingIdentifier(t *testing.T) {
	conn, _, err := db.Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	_, err = Positions(context.Background(), conn,
		[]string{"kota-lama-banyumas", "tidak-ada-poi"})
	if !errors.Is(err, ErrNotFound) {
		t.Fatalf("Positions error = %v, want ErrNotFound", err)
	}
}
