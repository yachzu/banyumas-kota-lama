package db

import "testing"

func TestRequiredColumnsNotNull(t *testing.T) {
	conn, _, err := Open()
	if err != nil {
		t.Skipf("database lokal tidak tersedia: %v", err)
	}
	defer conn.Close()

	cases := []struct{ table, column string }{
		{"poi", "kategori_id"},
		{"poi", "latitude"},
		{"poi", "longitude"},
		{"narasi", "teks_narasi"},
	}
	for _, c := range cases {
		var nullable string
		err := conn.QueryRow(`SELECT is_nullable FROM information_schema.columns
			WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
			c.table, c.column).Scan(&nullable)
		if err != nil {
			t.Fatalf("%s.%s: %v", c.table, c.column, err)
		}
		if nullable != "NO" {
			t.Errorf("%s.%s is nullable, want NOT NULL", c.table, c.column)
		}
	}
}
