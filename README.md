# Digital Toponymy Heritage Trail — Kota Lama Banyumas

Public Web App (PWA) menampilkan informasi toponimi/sejarah Kota Lama Banyumas,
diakses via QR fisik. Read-only MVP: peta Leaflet, narasi 4 bahasa, audio guide,
rute walking via OpenRouteService, scanner QR.

> **Status: MVP — implementasi belum dimulai.** Acuan UI: desain FigCraft
> `banyumas-kota-lama.figcraft` (13 layar + komponen + variable tema).

## Struktur Repo

```
app/
├── backend/                    # Go net/http REST API (read-only, deploy Vercel/VPS)
│   ├── api/                    # Entry Vercel serverless
│   ├── cmd/server/             # Entry Docker/standalone (graceful shutdown)
│   ├── cmd/migrate/            # Migrasi goose sadar-env: up | down | status
│   ├── internal/               # config, db, models, repositories, services,
│   │                           #   handlers, middleware, server
│   └── migrations/             # schema + seed konten (SQL)
└── frontend/                   # React + Vite + TS PWA (deploy Cloudflare)
    ├── src/
    │   ├── api/                # client, types, hooks fetch
    │   ├── components/
    │   │   ├── ui/             # Button, Card, Chip, Modal, Sheet, Icon
    │   │   ├── layout/         # AppShell, TopBar, BottomNav
    │   │   ├── map/            # MapCanvas, MarkerLayer, BottomDrawer, Geofence
    │   │   └── poi/            # PoiCard, AudioPlayer, Gallery, Narration
    │   ├── pages/              # satu file per layar
    │   ├── hooks/              # useGeolocation, useVisits, useTheme
    │   ├── i18n/               # id, en, cn, jp
    │   ├── utils/              # pure: haversine, storage, format
    │   ├── styles/             # tokens.css (dari variable FigCraft), global.css
    │   └── test/               # setup vitest
    ├── e2e/                    # Playwright
    └── public/assets/          # audio/<identifier>/, poi/<identifier>/, flags/, logo/, icons/
content/                        # narasi markdown per POI — sumber seed, tidak di-deploy
deploy/                         # jalur VPS: docker-compose, Dockerfile, nginx
docs/                           # PRD, TTD, openapi, db-schema, roadmap, konten-swap
├── specs/                      # design & spec keputusan
├── plans/                      # rencana implementasi per fase
└── reports/                    # laporan testing & audit
```

## Prasyarat

- Go 1.22+ · Node 20+ · Docker (Postgres dev + integration test)

## Setup Lokal

Belum ada kode. Rencana implementasi ditulis di `docs/plans/` saat development dimulai.

## Dokumentasi

- `docs/PRD.md` · `docs/TTD.md` · `docs/openapi.yaml` · `docs/db-schema.sql` · `docs/roadmap.md`
- `docs/branching.md` — branch, environment, dan alur rilis
- `docs/konten-swap.md` — prosedur integrasi konten final UNSOED
- `docs/specs/` · `docs/plans/` — desain dan rencana implementasi
- `AGENTS.md` — konteks wajib untuk AI agent (stack, scope, kontrak API)
