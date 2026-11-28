package main

import (
	"fmt"
	"os"

	"github.com/pressly/goose/v3"
	"github.com/xos/banyumas-kota-tua/internal/db"
	"github.com/xos/banyumas-kota-tua/migrations"
)

func main() {
	if len(os.Args) != 2 {
		fmt.Fprintln(os.Stderr, "usage: go run ./cmd/migrate up|down|status")
		os.Exit(2)
	}

	conn, dsn, err := db.Open()
	if err != nil {
		fmt.Fprintln(os.Stderr, "db:", err)
		os.Exit(1)
	}
	defer conn.Close()

	goose.SetBaseFS(migrations.FS)
	if err := goose.SetDialect("postgres"); err != nil {
		fmt.Fprintln(os.Stderr, "dialect:", err)
		os.Exit(1)
	}

	switch os.Args[1] {
	case "up":
		err = goose.Up(conn, ".")
	case "down":
		err = goose.Down(conn, ".")
	case "status":
		err = goose.Status(conn, ".")
	default:
		fmt.Fprintln(os.Stderr, "perintah tidak dikenal:", os.Args[1])
		os.Exit(2)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "migrate:", err)
		os.Exit(1)
	}
	fmt.Println("target:", db.Mask(dsn))
}
