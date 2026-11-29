# Rencana Implementasi 0001 — Fondasi

| Field | Detail |
|---|---|
| Status | Belum dimulai |
| Acuan | `docs/specs/2026-11-28-routing-dan-stack-design.md`, `docs/TTD.md`, `docs/PRD.md` |
| Definisi selesai | Semua task centang + `go test ./...`, `npm run test`, `npm run build` hijau |

## Fase 0 — Scaffold

- [ ] 0.1 `app/backend`: `go mod init`, `go.mod` dengan Go 1.22+, struktur
      `cmd/server`, `cmd/migrate`, `internal/{config,db,models,repositories,services,handlers,middleware,server}`, `api/index.go`.
- [ ] 0.2 Backend minimal: `GET /health` → `{"status":"ok"}` lewat `net/http` `ServeMux`,
      verifikasi `curl localhost:8080/health`.
- [ ] 0.3 `app/frontend`: `npm create vite@latest . -- --template react-ts`,
      `package.json` dengan script `dev`, `build`, `test`, `lint`.
- [ ] 0.4 Dependensi frontend: `react-router`, `@tanstack/react-query`, `leaflet`,
      `html5-qrcode`, `tailwindcss@4`, `vite-plugin-pwa`, vitest + testing-library.
- [ ] 0.5 Konfigurasi: `.env.example` backend (`PORT`, `ALLOWED_ORIGINS`, `ACTIVE_DB`,
      `DATABASE_URL_LOCAL`, `DATABASE_URL_NEON`, `ORS_API_KEY`, `OSRM_BASE_URL`) dan frontend
      (`VITE_API_BASE_URL`). Pastikan keduanya ter-ignore git.
- [ ] 0.6 Token desain: `src/styles/tokens.css` berisi 9 warna semantic (light/dark),
      radius 6/12/24, spacing 8/16/24/40, font Plus Jakarta Sans + Inter self-host.
      Konvensi nama menunggu konfirmasi — pakai nama variable FigCraft untuk sementara.
- [ ] 0.7 `main.tsx`: `QueryClientProvider`, router, `AppShell`, atribut `data-theme`
      di `<html>` dari `localStorage`/`prefers-color-scheme`.

## Fase 1 — Database

- [ ] 1.1 Migration `0001_initial_schema.sql`: enum `bahasa_code`, tabel `kategori`,
      `poi`, `narasi`, index + trigger `updated_at` (sumber: `docs/db-schema.sql`).
- [ ] 1.2 `cmd/migrate` dengan perintah `up|down|status`, mendukung `ACTIVE_DB`.
- [ ] 1.3 Migration `0002_seed_poi.sql`: 12 POI + 4 kategori + 48 narasi dari
      `content/<identifier>/narasi/`; `audio_url` mengacu ke
      `public/assets/audio/<identifier>/`. Verifikasi jumlah baris.
- [ ] 1.4 Uji fallback bahasa narasi langsung via SQL (`id` → `en` → `id`).

## Fase 2 — Backend API

- [ ] 2.1 `GET /api/v1/poi` dengan envelope `{data, meta}` + filter `?kategori_id=`.
- [ ] 2.2 `GET /api/v1/poi/:identifier` (404 bila tidak ada).
- [ ] 2.3 `GET /api/v1/poi/:identifier/narasi?lang=`.
- [ ] 2.4 `GET /api/v1/kategori`.
- [ ] 2.5 Middleware: CORS sesuai `ALLOWED_ORIGINS`, rate limit per IP,
      security headers, recovery panic → seluruh error berbentuk `{"message":"..."}`.
- [ ] 2.6 `GET /api/v1/rute?poi=...`: resolusi identifier → koordinat, lalu rantai
      ORS `foot-walking` (8 s) → OSRM public demo (5 s) → garis lurus. Untuk source
      `osrm`, hitung ulang durasi dengan 4,5 km/jam. Sertakan `source` dan `fallback`
      di `data`; cache in-memory TTL 24 jam. Verifikasi tiga skenario dengan mock HTTP.
- [ ] 2.7 Unit test handler/service + test integrasi rute: ORS sukses, ORS gagal→OSRM
      sukses (durasi dihitung ulang), keduanya gagal→garis lurus.
- [ ] 2.8 `api/index.go`: handler Vercel tanpa adaptor, verifikasi bentuk fungsi.

## Fase 3 — Satu alur vertikal

- [ ] 3.1 `src/api/client.ts` + hooks TanStack Query untuk 5 endpoint.
- [ ] 3.2 `AppShell` + `BottomNav` (5 tab) + TopBar; transisi antar halaman.
- [ ] 3.3 `i18n/index.ts` + JSON `id`, `en`, `cn`, `jp` (parity test 4 bahasa).
- [ ] 3.4 Halaman **Detail Situs** end-to-end: data POI asli, narasi per bahasa,
      audio player, galeri, tab Narasi/Galeri/Lainnya, back button.
- [ ] 3.5 Verifikasi visual terhadap frame FigCraft `Detail Situs` (402×874).

## Fase 4 — Sisanya

- [ ] 4.1 Onboarding (bahasa + izin GPS, deep link QR → detail).
- [ ] 4.2 Beranda (terdekat, kategori, rekomendasi, progress kunjungan).
- [x] 4.3 Peta (idle, search, bottom drawer) + marker + polygon geofence
      (`site-boundaries.geojson`, prioritas bangunan > sub-area > area induk).
- [ ] 4.4 Scan QR (permission ask/deny/camera) + torch bila tersedia.
- [ ] 4.5 Spot (katalog + search + filter kategori).
- [ ] 4.6 Tentang (panduan, cara kerja, kredit, ganti bahasa, ganti tema).
- [ ] 4.7 Rute: nearest neighbor client-side, panggil `/api/v1/rute`, polyline +
      jarak/sisa realtime. Tampilkan label sesuai `source`: "rute jalan kaki" /
      "rute perkiraan (mengikuti jalan)" / "rute perkiraan (garis lurus)".
- [ ] 4.8 Playwright E2E untuk alur QR → onboarding → detail → rute.

## Fase 5 — Penutup

- [ ] 5.1 PWA manifest + service worker via `vite-plugin-pwa` (aset diam).
- [ ] 5.2 Deploy frontend Cloudflare + backend Vercel dari tag `v1.0.0`.
- [ ] 5.3 Migrasi DB produksi, smoke test 5 endpoint + ORS fallback.

## Catatan

- Setiap task kecil (2–30 menit) dengan deliverable yang bisa diuji.
- Tidak ada file `.gitkeep` baru — folder muncul bersama file pertama.
- Commit memakai Conventional Commits seperti `feat(backend): ...`.
