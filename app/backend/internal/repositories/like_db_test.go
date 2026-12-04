package repositories

import (
	"context"
	"database/sql"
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
	assertLiked(t, conn, identifier, visitor, true)

	again, err := SetLike(ctx, conn, identifier, visitor, true)
	if err != nil {
		t.Fatalf("like lagi: %v", err)
	}
	if again.LikeCount != 149 || !again.Liked {
		t.Fatalf("double like = %+v, want liked=true count=149", again)
	}
	assertLiked(t, conn, identifier, visitor, true)

	unliked, err := SetLike(ctx, conn, identifier, visitor, false)
	if err != nil {
		t.Fatalf("unlike: %v", err)
	}
	if unliked.Liked || unliked.LikeCount != 148 {
		t.Fatalf("after unlike = %+v, want liked=false count=148", unliked)
	}
	assertLiked(t, conn, identifier, visitor, false)
}

func assertLiked(t *testing.T, conn interface {
	QueryRowContext(context.Context, string, ...any) *sql.Row
}, identifier, visitor string, want bool) {
	t.Helper()
	var got bool
	err := conn.QueryRowContext(context.Background(), `SELECT EXISTS(
		SELECT 1 FROM poi_like pl JOIN poi p ON p.id = pl.poi_id
		WHERE p.identifier = $1 AND pl.visitor_id = $2)`, identifier, visitor).Scan(&got)
	if err != nil {
		t.Fatalf("query liked: %v", err)
	}
	if got != want {
		t.Fatalf("db liked = %v, want %v", got, want)
	}
}
