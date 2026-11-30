package repositories

import (
	"context"
	"testing"

	"github.com/xos/banyumas-kota-tua/internal/db"
)

func TestLikeDBSiklus(t *testing.T) {
	conn, _, err := db.Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	ctx := context.Background()
	identifier := "kota-lama-banyumas"
	visitor := "test-0001"
	_, err = conn.ExecContext(ctx, `DELETE FROM poi_like pl USING poi p
		WHERE pl.poi_id = p.id AND p.identifier = $1 AND pl.visitor_id = $2`, identifier, visitor)
	if err != nil {
		t.Fatalf("cleanup: %v", err)
	}

	liked, err := SetLike(ctx, conn, identifier, visitor, true)
	if err != nil {
		t.Fatalf("like: %v", err)
	}
	if !liked.Liked || liked.LikeCount != 149 {
		t.Fatalf("after like = %+v, want liked=true count=149", liked)
	}

	again, err := SetLike(ctx, conn, identifier, visitor, true)
	if err != nil {
		t.Fatalf("like lagi: %v", err)
	}
	if again.LikeCount != 149 {
		t.Fatalf("double like count = %d, want 149", again.LikeCount)
	}

	unliked, err := SetLike(ctx, conn, identifier, visitor, false)
	if err != nil {
		t.Fatalf("unlike: %v", err)
	}
	if unliked.Liked || unliked.LikeCount != 148 {
		t.Fatalf("after unlike = %+v, want liked=false count=148", unliked)
	}
}
