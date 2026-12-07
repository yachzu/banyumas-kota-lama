# Digital Toponymy Heritage Trail — Kota Lama Banyumas

PWA yang menampilkan informasi toponimi/sejarah Kota Lama Banyumas kepada
wisatawan, diakses melalui kode QR fisik. Fitur: peta Leaflet + OpenStreetMap,
narasi dan audio guide 4 bahasa (`id`, `en`, `cn`, `jp`), rute jalan kaki dari
posisi pengguna via OpenRouteService dengan fallback, metadata jarak/waktu per
situs dari ORS Matrix, route bar single/multiple dengan progres kunjungan,
scanner QR, geofence kunjungan, like anonim per
perangkat (CR-001), sapaan berbasis terbit/terbenam matahari, preferensi rute di
Tentang, serta skeleton + kartu error di setiap halaman data. Nama situs dan
kategori mengikuti bahasa (kamus i18n), dan audio yang tidak tersedia ditandai
di tombol putar.

> **Status (7 Desember 2026):** Rilis 0.1.0 + penyempurnaan Detail Situs, dark theme, i18n, dan
> state loading/error sudah di-merge ke branch `development` (6–7 Des);
> `main` masih baseline rilis `v0.1.0`.
> Yang tertunda: deployment produksi (kredensial Vercel & Neon) dan
> konten final UNSOED (narasi tervalidasi, audio narator, foto galeri). Acuan UI
> adalah desain FigCraft yang sudah disesuaikan dengan konten final — frame
> 402×874 bukan ukuran tetap.

## Struktur Repo

```
app/
├── backend/                    # Go 1.26.10 — net/http REST API
│   ├── api/                    # entry Vercel serverless (index.go)
│   ├── cmd/
│   │   ├── migrate/            # goose: up | down | status
│   │   └── server/             # standalone + graceful shutdown
│   ├── internal/
│   │   ├── db/                 # koneksi database
│   │   ├── handlers/           # handler HTTP
│   │   ├── middleware/         # CORS, rate limit, security headers, recovery
│   │   ├── models/             # struct response
│   │   ├── repositories/       # query SQL
│   │   ├── route/              # ORS directions → OSRM → garis lurus
│   │   ├── matrix/             # ORS matrix → haversine (jarak per situs)
│   │   └── server/             # ServeMux + 8 path
│   └── migrations/             # 0001 schema, 0002 seed, 0003 poi_like, 0004 constraints,
│                               #   0005 foto POI, embed.go
└── frontend/                   # React 19 + Vite 8 + TypeScript PWA
    ├── src/
    │   ├── api/                # client, errors, types, hooks (TanStack Query)
    │   ├── components/         # BottomNav, PoiCard, GeofenceToast, NotificationCard,
    │   │   │                   #   DesignOverlay, DevStatePanel, ErrorCard, AudioButton,
    │   │   │                   #   Skeleton, RouteSkeleton, PoiImage, backgrounds/, icons/
    │   │   └── map/            # MapDrawer, RouteBar, WarningModal, marker.ts
    │   ├── dev/                # daftar state pratinjau (?state=)
    │   ├── hooks/              # useGeolocation, useGeofence, useGreeting, useTheme,
    │   │                       #   useVisited, useRoutePreference, useDragScroll
    │   ├── i18n/               # id, en, cn, jp + helper t() + i18n.test.ts
    │   ├── pages/              # Onboarding, Home, Map, Scan, Spot,
    │   │                       #   About, PoiDetail
    │   ├── styles/             # tokens.css
    │   ├── test/               # setup vitest
    │   ├── utils/              # distance, geofence, home, routeProgress, sun, visitor,
    │   │                       #   visits, chime, kategori, siteName, poiImage (+ test)
    │   └── App.tsx, main.tsx, index.css
    ├── scripts/                # generate-images.mjs (WebP per varian)
    └── public/assets/          # audio/<identifier>/, poi/<identifier>/{thumbnails,cover,
                                #   carousel-image}/, boundaries/, flags/, logo/
content/                        # narasi, coordinates.json, boundary GeoJSON,
                                #   tts.config.json — sumber seed, bukan aset runtime
docs/                           # PRD, TTD, openapi, db-schema, roadmap,
                                #   branching, konten-swap, dev-states, specs/, plans/
scripts/                        # generate-tts.mjs
```

Tidak ada folder `deploy/` atau `components/ui|layout/`. E2E Playwright ada di
`app/frontend/e2e/`, dan konfigurasi Vercel ada di `app/{backend,frontend}/vercel.json`.
Jalur VPS/Nginx/Docker baru dibuat saat migrasi/scale-up.

## Aset gambar

Foto POI disimpan sebagai WebP di `public/assets/poi/<identifier>/` dengan empat
varian: `thumbnails/` (grid galeri, 480 px), `cover/` (kartu kecil 1:1, 400 px),
`carousel-image/` (kartu lebar + hero, 1200×900), dan root (zoom, 1600 px).
Total ±28 MB untuk 206 file; tidak ikut precache PWA.

Dibuat sekali dari crop mentah (di luar repo) — bukan saat build:

```sh
cd app/frontend
npm run images -- --src <folder-crop>
```

`src/test/imageBudget.test.ts` gagal kalau ada varian melebihi budget ukuran.

## Prasyarat

- Go 1.26.10
- Node 20.19+ (Vite 8)
- PostgreSQL (lokal atau Neon) untuk backend

## Setup Lokal

Backend — salin `.env.example` ke `.env`, isi `DATABASE_URL_LOCAL`, lalu:

```sh
cd app/backend
go run ./cmd/migrate up
go run ./cmd/server
# http://localhost:8080/health
```

Frontend (proxy `/api` → `localhost:8080` sudah ada di `vite.config.ts`):

```sh
cd app/frontend
npm install
npm run dev
# http://localhost:5173
```

Tanpa `ORS_API_KEY`, endpoint rute otomatis memakai OSRM lalu garis lurus.

Flag khusus dev (hanya aktif saat `import.meta.env.DEV`) ada di panel chip
**DEV** kiri bawah: `?state=loading|slow|empty|network|server|generic` untuk
semua halaman data, plus state khusus `/map` dan `/scan`. `?preview=truncate`
mengganti nama POI pertama di kartu populer dengan nama panjang untuk mengecek
`line-clamp`. Daftar lengkap: `docs/dev-states.md`.

## Test

```sh
cd app/backend  && go test ./...
cd app/frontend && npm test   # 40 file / 320 test
cd app/frontend && npm run e2e # Playwright smoke (butuh Chromium)
cd app/frontend && npm run lighthouse -- https://<domain> # butuh Chrome; laporan di lighthouse-report/
cd app/frontend && npm run lint && npm run build
```

## Kontrak API

8 path / 9 operasi: `GET /health`; `GET /api/v1/poi`;
`GET /api/v1/poi/:identifier`; `GET /api/v1/poi/:identifier/narasi?lang=`;
`GET /api/v1/kategori`; `GET /api/v1/rute?poi=...&origin=lat,lng` (origin opsional);
`GET /api/v1/rute/matrix?origin=lat,lng` (CR-002, jarak per situs);
`PUT`/`DELETE /api/v1/poi/:identifier/like` (CR-001, header `X-Visitor-Id`).
Spesifikasi lengkap ada di `docs/openapi.yaml`.

## Dokumentasi

- `docs/PRD.md` · `docs/TTD.md` · `docs/openapi.yaml` · `docs/db-schema.sql`
- `docs/roadmap.md` — status fase & deliverable
- `docs/branching.md` — branch, environment, versi, alur rilis
- `docs/konten-swap.md` — prosedur integrasi konten final UNSOED
- `docs/dev-states.md` — state pratinjau dev (`?state=` + panel DEV)
- `docs/specs/` · `docs/plans/` — desain & rencana (sebagian snapshot historis)
- `AGENTS.md` — konteks wajib untuk AI agent
