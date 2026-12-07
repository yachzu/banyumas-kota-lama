# Rencana Implementasi 0001 — Fondasi

> **Snapshot historis rencana awal.** Checklist di bawah ditandai ulang per
> 30 November 2026 mengikuti kondisi riil di branch `development`. Rencana ini
> bukan status terkini — rujuk `README.md`, `docs/roadmap.md`, `AGENTS.md`.

| Field | Detail |
|---|---|
| Status | Selesai untuk scope rilis 0.1.0 kode; tersisa deploy produksi & konten final UNSOED |
| Acuan | `docs/specs/2026-11-28-routing-dan-stack-design.md`, `docs/TTD.md`, `docs/PRD.md` |
| Definisi selesai | Semua task centang + `go test ./...`, `npm test`, `npm run lint`, `npm run build` hijau |

## Fase 0 — Scaffold

- [x] 0.1 `app/backend`: `go mod init` (Go 1.26.10), struktur `cmd/server`, `cmd/migrate`, `internal/{db,models,repositories,route,middleware,handlers,server}`, `api/index.go`.
- [x] 0.2 Backend minimal: `GET /health` → `{"status":"ok"}` lewat `net/http` `ServeMux`.
- [x] 0.3 `app/frontend`: Vite + React + TypeScript; script `dev`, `build`, `test`, `lint` (`oxlint`).
- [x] 0.4 Dependensi frontend: `react-router-dom`, `@tanstack/react-query`, `leaflet`, `html5-qrcode`, `tailwindcss@4`, `vite-plugin-pwa`, vitest + testing-library, `lucide-react`, `ogl`.
- [x] 0.5 Konfigurasi: `.env.example` backend (`PORT`, `ALLOWED_ORIGINS`, `ACTIVE_DB`, `DATABASE_URL_LOCAL`, `DATABASE_URL_NEON`, `ORS_API_KEY`, `OSRM_BASE_URL`). Frontend memakai `VITE_API_BASE_URL` (opsional) dan proxy `/api` → `:8080`. File `.env` ter-ignore git.
- [x] 0.6 Token desain: `src/styles/tokens.css` (9 warna semantic light/dark, radius/spacing, font Plus Jakarta Sans + Inter self-host).
- [x] 0.7 `main.tsx`: `QueryClientProvider`, `BrowserRouter`, `I18nProvider`, atribut `data-theme` di `<html>` dari `localStorage`/`prefers-color-scheme`. (Tidak ada komponen `AppShell` terpisah — `App.tsx` langsung merender halaman.)

## Fase 1 — Database

- [x] 1.1 Migration `0001_initial_schema.sql`: enum `bahasa_code`, tabel `kategori`, `poi`, `narasi`, index + trigger `updated_at`.
- [x] 1.2 `cmd/migrate` dengan perintah `up|down|status`, mendukung `ACTIVE_DB`.
- [x] 1.3 Migration `0002_seed_poi.sql`: 12 POI + 4 kategori + 48 narasi dari `content/<identifier>/narasi/`; `audio_url` mengacu ke `public/assets/audio/<identifier>/`.
- [x] 1.4 Uji fallback bahasa narasi (`id` → `en` → `id`) terimplementasi di handler/repository.
- [x] 1.5 (CR-001) Migration `0003_poi_like.sql`: tabel `poi_like` + seed like fiktif development.

## Fase 2 — Backend API

- [x] 2.1 `GET /api/v1/poi` dengan envelope `{data, meta}` + filter `?kategori_id=`.
- [x] 2.2 `GET /api/v1/poi/:identifier` (404 bila tidak ada).
- [x] 2.3 `GET /api/v1/poi/:identifier/narasi?lang=`.
- [x] 2.4 `GET /api/v1/kategori`.
- [x] 2.5 Middleware: CORS sesuai `ALLOWED_ORIGINS`, rate limit per IP, security headers, recovery panic → seluruh error berbentuk `{"message":"..."}`.
- [x] 2.6 `GET /api/v1/rute?poi=...`: resolusi identifier → koordinat, rantai ORS `foot-walking` (8 s) → OSRM public demo (5 s, durasi dihitung ulang 4,5 km/jam) → garis lurus. `source`/`fallback` di `data`, cache in-memory TTL 24 jam, maksimal 10 POI tanpa duplikat.
- [x] 2.7 Unit test handler/service + test rute: ORS sukses, ORS gagal→OSRM sukses, keduanya gagal→garis lurus.
- [x] 2.8 `api/index.go`: handler Vercel tanpa adaptor. (File ada; konfigurasi deploy Vercel belum dibuat.)
- [x] 2.9 (CR-001) `PUT`/`DELETE /api/v1/poi/:identifier/like` dengan `X-Visitor-Id` wajib, idempoten; `like_count`/`liked_by_me` turunan query.

## Fase 3 — Satu alur vertikal

- [x] 3.1 `src/api/client.ts` + hooks TanStack Query untuk seluruh endpoint.
- [x] 3.2 `BottomNav` (5 tab) + navigasi antar halaman.
- [x] 3.3 `i18n/index.tsx` + JSON `id`, `en`, `cn`, `jp` (parity test 4 bahasa).
- [x] 3.4 Halaman **Detail Situs** end-to-end: data POI asli, narasi per bahasa, audio player, galeri, tab Narasi/Galeri/Lainnya, back button, like.
- [ ] 3.5 Verifikasi visual pixel-perfect terhadap frame FigCraft `Detail Situs` (402×874) — **tidak dilakukan dengan sengaja**; UI final mengikuti penyesuaian desain, frame bukan ukuran tetap.

## Fase 4 — Sisanya

- [x] 4.1 Onboarding (bahasa + izin GPS, deep link QR → detail).
- [x] 4.2 Beranda (terdekat, kategori, rekomendasi, progress kunjungan, like).
- [x] 4.3 Peta (idle, search, bottom drawer) + marker + polygon geofence (`site-boundaries.geojson`, prioritas bangunan > sub-area > area induk).
- [x] 4.4 Scan QR (permission ask/deny/camera).
- [x] 4.5 Spot (katalog + search + filter kategori).
- [x] 4.6 Tentang (panduan, cara kerja, kredit, ganti bahasa, ganti tema).
- [x] 4.7 Rute: nearest neighbor client-side, panggil `/api/v1/rute`, polyline + jarak/sisa realtime, label sesuai `source`.
- [ ] 4.8 Playwright E2E untuk alur QR → onboarding → detail → rute — tidak ada di scope saat ini.

## Fase 5 — Penutup

- [x] 5.1 PWA manifest + service worker via `vite-plugin-pwa` (aset diam).
- [ ] 5.2 Deploy frontend Cloudflare + backend Vercel dari tag `v0.1.0` — tertunda (kredensial & konfigurasi belum ada).
- [ ] 5.3 Migrasi DB produksi, smoke test 7 path + ORS fallback — tertunda bersama deploy.

## Catatan

- Setiap task kecil (2–30 menit) dengan deliverable yang bisa diuji.
- Tidak ada file `.gitkeep` baru — folder muncul bersama file pertama.
- Commit memakai Conventional Commits seperti `feat(backend): ...`.
- Status terkini dan sisa pekerjaan: `docs/roadmap.md`.
