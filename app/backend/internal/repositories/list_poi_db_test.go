package repositories

import (
	"context"
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/db"
)

func TestListPOIWithoutCategory(t *testing.T) {
	conn, _, err := db.Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	pois, err := ListPOI(context.Background(), conn, 0, "")
	if err != nil {
		t.Fatalf("ListPOI: %v", err)
	}
	if len(pois) == 0 {
		t.Fatal("expected POI list, got empty")
	}
	if pois[0].LikeCount <= 0 {
		t.Fatalf("first POI like_count = %d, want > 0", pois[0].LikeCount)
	}
	if pois[0].LikedByMe {
		t.Fatal("liked_by_me should be false without visitor")
	}
}
