package db

import "testing"

func TestResolveDSN(t *testing.T) {
	t.Run("explicit url wins", func(t *testing.T) {
		t.Setenv("DATABASE_URL", "postgres://a:b@host/db")
		t.Setenv("ACTIVE_DB", "neon")
		got, err := ResolveDSN()
		if err != nil || got != "postgres://a:b@host/db" {
			t.Fatalf("got %q, err %v", got, err)
		}
	})

	t.Run("local is default profile", func(t *testing.T) {
		t.Setenv("DATABASE_URL", "")
		t.Setenv("ACTIVE_DB", "")
		t.Setenv("DATABASE_URL_LOCAL", "postgres://local")
		got, err := ResolveDSN()
		if err != nil || got != "postgres://local" {
			t.Fatalf("got %q, err %v", got, err)
		}
	})

	t.Run("unknown profile", func(t *testing.T) {
		t.Setenv("DATABASE_URL", "")
		t.Setenv("ACTIVE_DB", "dev")
		if _, err := ResolveDSN(); err == nil {
			t.Fatal("expected error")
		}
	})
}

func TestMask(t *testing.T) {
	got := Mask("postgres://user:secret@host/db")
	if got != "postgres://user:***@host/db" {
		t.Fatalf("got %q", got)
	}
}
