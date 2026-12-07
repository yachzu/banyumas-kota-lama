# Deployment Runbook — Vercel + Neon

Tanggal: 6 Desember 2026
Status: konfigurasi siap; deployment pertama menunggu kredensial.

## 1. Project Vercel

Dua project terpisah dari repo yang sama:

| Project | Root Directory | Framework | Build | Output |
|---|---|---|---|---|
| Backend | `app/backend` | Other (`"framework": null` di `vercel.json`) | default Go builder | fungsi `api/index.go` |
| Frontend | `app/frontend` | Vite | `npm run build` | `dist` |

`app/backend/vercel.json` memaksa mode file-function (bukan Go server preset)
dan menulis ulang `/health` serta `/api/v1/*` ke `/api/index`. Jangan mengubah
framework ke "Go" tanpa menghapus rewrites.

Matikan **Production auto-deploy** dari Git integration di kedua project;
production hanya lewat `.github/workflows/deploy.yml` pada tag `v*`.

## 2. Environment backend (Vercel → Project → Settings → Environment Variables)

| Variable | Nilai |
|---|---|
| `DATABASE_URL` | DSN **pooled** Neon (`...-pooler...`) sebagai role aplikasi, `sslmode=require` |
| `ALLOWED_ORIGINS` | domain production frontend, tanpa trailing slash |
| `ORS_API_KEY` | key OpenRouteService |
| `TRUST_PROXY` | `1` |
| `DB_MAX_OPEN_CONNS` | `3` |
| `DB_MAX_IDLE_CONNS` | `1` |
| `DB_CONN_MAX_LIFETIME_MIN` | `15` |
| `DB_CONN_MAX_IDLE_TIME_MIN` | `5` |

`ACTIVE_DB` tidak perlu di Vercel karena `DATABASE_URL` eksplisit menang.

## 3. Environment frontend

| Variable | Kapan | Nilai |
|---|---|---|
| `VITE_API_BASE_URL` | build-time | `https://<backend-domain>/api/v1` |

Nilai ini harus ada di **Vercel project environment** frontend (Production)
karena Vercel membangun ulang di server. Workflow juga meneruskannya lewat
`--build-env` sebagai jaring pengaman. Tanpa nilai ini bundle memakai
`/api/v1` (same-origin) dan request akan jatuh ke SPA frontend.

Header keamanan (CSP, `Referrer-Policy`, `Permissions-Policy`, `nosniff`, `X-Frame-Options`)
ditetapkan di `app/frontend/vercel.json` untuk semua path. CSP mengizinkan tile
OpenStreetMap (`https://*.tile.openstreetmap.org`) dan `connect-src https:` untuk domain
backend; `Permissions-Policy` mengizinkan kamera dan geolokasi same-origin untuk scan QR dan
rute. Tidak ada header Authorization di rilis 0.1.0.

## 4. Neon

- Production memakai branch **`production`** (`br-autumn-forest-bid48j7v`).
- Branch **`development`** adalah staging dan **expired 2026-12-12**; perpanjang
  atau buat ulang sebelum tanggal itu.
- Migrasi memakai DSN **direct** sebagai owner (`DATABASE_URL_NEON_PROD` di
  GitHub Actions), bukan pooled.
- Runtime Vercel memakai DSN **pooled** sebagai role aplikasi, bukan `AI_Agent`.
- Role `AI_Agent` (bila dibuat) hanya untuk audit MCP: `SELECT` di schema
  `public`. Jangan memakainya sebagai `DATABASE_URL` runtime.

Per 7 Desember 2026, branch produksi masih kosong (belum ada tabel); schema
diisi oleh `go run ./cmd/migrate up` pada deploy pertama. Role `AI_Agent`
(read-only) dan `app_runtime` dibuat manual di konsol Neon pada branch
produksi, dengan `ALTER DEFAULT PRIVILEGES ... GRANT SELECT` agar tabel hasil
migrasi otomatis terbaca. Karena `poi_like` belum ada saat role dibuat,
`GRANT INSERT, DELETE ON poi_like` dijalankan workflow setelah langkah migrasi
(lihat `.github/workflows/deploy.yml`). Host pooler produksi yang dilaporkan
Neon: `ep-wandering-band-bivmd3v2-pooler.c-5.ap-southeast-1.aws.neon.tech`
(endpoint `ep-wandering-band-bivmd3v2`); password tidak disimpan di repo.

Grant minimum role runtime:

```sql
GRANT CONNECT ON DATABASE neondb TO app_runtime;
GRANT USAGE ON SCHEMA public TO app_runtime;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO app_runtime;
GRANT INSERT, DELETE ON poi_like TO app_runtime;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO app_runtime;
```

CR-001 like membutuhkan `INSERT`/`DELETE` pada `poi_like`; role `SELECT`-only
akan membuat tombol like gagal 500.

## 5. GitHub Actions secrets

| Secret | Dipakai |
|---|---|
| `VERCEL_TOKEN` | deploy kedua project |
| `VERCEL_ORG_ID` | deploy kedua project |
| `VERCEL_PROJECT_ID_BE` | backend |
| `VERCEL_PROJECT_ID_FE` | frontend |
| `DATABASE_URL_NEON_PROD` | migrasi (direct, owner) |
| `BACKEND_URL` | readiness + CORS smoke |
| `FRONTEND_URL` | CORS + frontend smoke |
| `VITE_API_BASE_URL` | build frontend |

Nilai tanpa trailing slash. `ORS_API_KEY` tidak perlu di Actions; cukup di
Vercel backend.

## 6. Urutan deploy (tag `v*`)

1. Verifikasi commit tag adalah ancestor `main`.
2. `go run ./cmd/migrate up` ke Neon production (direct DSN).
3. Deploy backend, lalu `GET /api/v1/kategori` (retry ~30 s) dan cek header
   `Access-Control-Allow-Origin` untuk `FRONTEND_URL`.
4. Build + deploy frontend dengan `VITE_API_BASE_URL`.
5. `GET FRONTEND_URL` harus 200.

## 7. Audit manual setelah deploy

```bash
cd app/frontend
CHROME_PATH=<chrome> npm run lighthouse -- https://<frontend-domain>
```

Lighthouse 13 tidak lagi punya kategori PWA; cek installability manual
(manifest, service worker, HTTPS). Laporan ditulis ke `lighthouse-report/`
(git-ignored).

## 8. Smoke yang belum otomatis

- Like round-trip `PUT` lalu `DELETE` dengan role runtime (butuh `poi_like`).
- Login QR/scan kamera dan audio produksi.
- Perilaku offline PWA: WebP/audio memang tidak di-precache.
