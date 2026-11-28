package migrations

import "embed"

// FS makes goose migrations available without filesystem paths on Vercel.
//
//go:embed *.sql
var FS embed.FS
