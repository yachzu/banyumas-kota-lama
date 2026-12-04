package db

import (
	"context"
	"database/sql"
	"fmt"
	"os"
	"regexp"
	"strconv"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/joho/godotenv"
)

// Load reads .env when present. On Vercel the variables are already injected.
func Load() {
	_ = godotenv.Load()
}

// ResolveDSN picks an explicit DATABASE_URL first, then the ACTIVE_DB profile.
func ResolveDSN() (string, error) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn != "" {
		return dsn, nil
	}

	profile := os.Getenv("ACTIVE_DB")
	if profile == "" {
		profile = "local"
	}

	var key string
	switch profile {
	case "local":
		key = "DATABASE_URL_LOCAL"
	case "neon":
		key = "DATABASE_URL_NEON"
	default:
		return "", fmt.Errorf("profil ACTIVE_DB %q tidak dikenal", profile)
	}

	dsn = os.Getenv(key)
	if dsn == "" {
		return "", fmt.Errorf("%s kosong untuk profil %q", key, profile)
	}
	return dsn, nil
}

// Open resolves the DSN and verifies connectivity.
func Open() (*sql.DB, string, error) {
	Load()
	dsn, err := ResolveDSN()
	if err != nil {
		return nil, "", err
	}

	conn, err := sql.Open("pgx", dsn)
	if err != nil {
		return nil, "", err
	}
	conn.SetMaxOpenConns(envInt("DB_MAX_OPEN_CONNS", 10))
	conn.SetMaxIdleConns(envInt("DB_MAX_IDLE_CONNS", 5))
	conn.SetConnMaxLifetime(time.Duration(envInt("DB_CONN_MAX_LIFETIME_MIN", 15)) * time.Minute)
	conn.SetConnMaxIdleTime(time.Duration(envInt("DB_CONN_MAX_IDLE_TIME_MIN", 5)) * time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := conn.PingContext(ctx); err != nil {
		_ = conn.Close()
		return nil, "", err
	}
	return conn, dsn, nil
}

func envInt(key string, def int) int {
	n, err := strconv.Atoi(os.Getenv(key))
	if err != nil || n <= 0 {
		return def
	}
	return n
}

var dsnCredentials = regexp.MustCompile(`(://[^:/@]+):[^@/]+@`)

// Mask hides the password so the target can be printed safely.
func Mask(dsn string) string {
	return dsnCredentials.ReplaceAllString(dsn, "$1:***@")
}
