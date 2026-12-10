# Roadmap Proyek — Digital Toponymy Heritage Trail
## Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 0.1.0 |
| Tanggal | 16 Agustus 2026 (status disinkronkan 10 Desember 2026) |
| Status | Kode rilis `v0.1.1` sudah di `main` (domain `banyumaskotalama.com`); kandidat `v0.1.2` (teks Tentang/atribusi FIB) di `fix/about-app-text`; `development` disinkronkan ke `main` sebelum PR integrasi; konten final UNSOED masih menunggu |
| Referensi | `PRD.md`, `TTD.md`, `AGENTS.md` (semua di repo ini) |

---

## Fase 1: Rilis 0.1.0 — status saat ini

### Scope (terimplementasi)

- Public web app (PWA) — akses via browser mobile, tanpa instalasi native
- Peta interaktif Leaflet + OpenStreetMap dengan marker POI dan posisi pengguna
- Geofence berbasis satu polygon `content/boundaries/site-boundaries.geojson` (prioritas: bangunan → sub-area → area induk)
- Halaman detail POI: narasi toponimi, galeri gambar, audio guide
- 4 bahasa: Indonesia, Inggris, Mandarin, Jepang (`id`, `en`, `cn`, `jp`)
- Akses via QR code fisik: deep link + scanner QR built-in
- Rute wisata: polyline + jarak realtime, OpenRouteService `foot-walking` via backend, fallback OSRM → garis lurus; nearest neighbor client-side
- Katalog POI (pencarian + filter kategori) dan progress kunjungan (lokal per perangkat)
- Halaman Tentang: info aplikasi, panduan pengguna, cara kerja, kredit
- Pilihan tema terang/gelap, tersimpan per perangkat
- Backend REST API (Go `net/http`) — 8 path / 9 operasi (6 GET + `PUT`/`DELETE like` CR-001), tanpa autentikasi
- Database PostgreSQL — 4 tabel: `kategori`, `poi`, `narasi`, `poi_like`
- Ikon UI memakai `lucide-react`; logo UNSOED memakai `unsoed.svg`

### Deliverables

| Item | Status |
|------|--------|
| Dokumentasi (PRD, TTD, db-schema, openapi, roadmap) | ✅ Selesai & tersinkron |
| Desain acuan FigCraft (13 layar + komponen + variable tema) | ✅ Selesai; UI final mengikuti penyesuaian, bukan frame 402×874 tetap |
| Database schema & seed data (migrasi `0001`–`0004`) | ✅ Selesai |
| Backend API (8 path / 9 operasi) | ✅ Selesai |
| Backend: ORS `foot-walking` + fallback OSRM/garis lurus, ORS Matrix + haversine (CR-002) | ✅ Selesai |
| Frontend: Onboarding (bahasa + izin GPS) | ✅ Selesai |
| Frontend: Beranda (terdekat, progress kunjungan, kategori, rekomendasi, like) | ✅ Selesai |
| Frontend: Peta (idle, search, bottom drawer, route bar single/multiple dengan total tetap + sisa jarak per situs, badge urutan, metadata ORS Matrix, notifikasi "tiba", modal peringatan lokasi) | ✅ Selesai |
| Frontend: Scan QR (izin, ditolak, kamera) | ✅ Selesai |
| Frontend: Spot (katalog + pencarian + filter kategori) | ✅ Selesai |
| Frontend: Detail Situs (narasi, galeri, audio guide) | ✅ Selesai |
| Frontend: Detail Situs disamakan dengan FigCraft (carousel loop + autoplay, metadata tabel, pill bahasa, audio card, skeleton, error) | ✅ Selesai 6 Des 2026 (`feat/detail-situs-ui`) |
| Frontend: i18n lengkap — nama situs, kategori, judul aplikasi; test paritas key/placeholder | ✅ Selesai 6 Des 2026 |
| Frontend: skeleton Map/Scan/Detail, kartu error global, prefetch chunk peta | ✅ Selesai 6 Des 2026 |
| Frontend: dark theme dari palet colorfor.ai (light tetap token FigCraft) | ✅ Selesai 7 Des 2026 (`feat/dark-theme`) |
| Frontend: panel state dev (`?state=` untuk loading/slow/empty/network/server/generic) + `docs/dev-states.md` | ✅ Selesai 6 Des 2026 |
| Perbaikan: kunjungan hanya via geofence, rail Home bisa di-drag mouse, peringatan lokasi tanpa tombol ulang | ✅ Selesai 6 Des 2026 |
| Aset foto POI: 206 WebP 4 varian (grid/cover/carousel/zoom) dari 1,9 GB crop mentah + pipeline `npm run images` + test budget | ✅ Selesai 6 Des 2026 |
| Gambar: `PoiImage` dengan skeleton + placeholder rusak, pemetaan slot per varian, hero dinamis mengikuti jumlah `carousel-image` | ✅ Selesai 6 Des 2026 |
| Frontend: Tentang (panduan, cara kerja, bahasa, tema, preferensi rute) | ✅ Selesai |
| Frontend: Rute Wisata (user → situs dan user → terdekat → terjauh; polyline dua lapis; total statis; sisa jarak per situs; preferensi rute) | ✅ Selesai |
| Merge `feat/map-states` → `development` (peta, route bar, ORS matrix, perbaikan marker & fit) | ✅ Selesai 3 Des 2026 |
| Merge `feat/detail-situs-ui` → `development` (Detail Situs, i18n, skeleton/error, state dev) | ✅ Selesai 6 Des 2026 |
| Efisiensi API/ORS (snap origin 3 desimal, cache query 5 menit, rate limit IP + visitor, matrix N×N, gate viewport) | ✅ Selesai 4 Des 2026 |
| Frontend: i18n (4 bahasa) | ✅ Selesai |
| Frontend: PWA manifest & service worker | ✅ Selesai (precache app shell; audio & boundary butuh jaringan) |
| Frontend: Lucide icons + Topography background | ✅ Selesai |
| Frontend: State loading/error, animasi entrance, dan sapaan sun-based (NOAA) | ✅ Selesai |
| Konten: 12 POI + 48 narasi + koordinat + boundary final | ✅ Selesai (seed/development) |
| Audio TTS sementara 48/48 narasi | ✅ Selesai |
| Integrasi konten final UNSOED (narasi tervalidasi, audio narator, foto galeri) | ⏳ Menunggu data klien |
| Deployment production (Vercel + Neon) | 🟡 Konfigurasi siap; menunggu kredensial & deployment |
| E2E/Playwright | ✅ Smoke test di `app/frontend/e2e/`, jalan di CI |

Test saat ini: `go test ./...` (backend), `npm test` (328 test / 40 file), `npm run lint`, `npm run build`, `npm run e2e` (frontend) — hijau di `development`.

---

## Fase 2: Setelah 0.1.0 (belum terjadwal)

Fitur yang sengaja tidak masuk rilis 0.1.0 dan akan dipertimbangkan berdasarkan kebutuhan & pendanaan (butuh Change Request tersendiri — lihat AGENTS.md K-ASK-001):

| Item | Keterangan |
|------|------------|
| CMS Admin Dashboard | UI untuk kelola konten POI, narasi, galeri |
| Object Storage terpisah | Cloudinary/S3 untuk media assets |
| QR Code Generator | Generate QR langsung dari sistem |
| Dashboard Analytics | Tracking kunjungan, grafik, insight |
| Sistem akun/login | Autentikasi wisatawan/admin (juga akan menyelesaikan risiko like anonim) |
| Offline mode penuh | Caching penuh dengan service worker |
| Aplikasi native Android/iOS | React Native / Flutter |

> Fitur-fitur Fase 2 bukan penolakan permanen — hanya butuh Change Request &
> pendanaan di luar scope rilis 0.1.0 (lihat AGENTS.md Section 3).

---

## Keputusan Arsitektur

| Keputusan | Detail |
|-----------|--------|
| Frontend | React 19 + TypeScript + Vite 8, PWA |
| Peta | Leaflet + OpenStreetMap (gratis, ringan) |
| Routing | OpenRouteService `foot-walking` via backend (`ORS_API_KEY`); OSRM → garis lurus sebagai fallback; nearest neighbor client-side |
| Backend | Go 1.26.10 `net/http` standar, REST API read-only + like (CR-001) + matrix (CR-002), 8 path / 9 operasi |
| Database | PostgreSQL 4 tabel: `kategori`, `poi`, `narasi`, `poi_like` |
| Static assets | Deploy bersama frontend (tanpa object storage) |
| Auth | Tidak ada (identitas like = `X-Visitor-Id` anonim) |
| Tema | CSS custom properties, terang/gelap, tersimpan per perangkat |
| Hosting FE | Vercel (dua project terpisah dari backend; konfigurasi ada, deployment menunggu kredensial) |
| Hosting BE | Vercel (konfigurasi ada; jalur VPS + Nginx + Docker tersedia untuk migrasi) |

---

## Kontak

- **Klien**: Tim Peneliti Hibah Riset Toponimi, Universitas Jenderal Soedirman
- **Pengembang**: Tim teknis — lihat `AGENTS.md` untuk konteks lebih lanjut
