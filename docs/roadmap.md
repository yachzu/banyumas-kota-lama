# Roadmap Proyek — Digital Toponymy Heritage Trail
## Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 1.0 |
| Tanggal | 16 Agustus 2026 |
| Status | Planning — belum ada kode; acuan UI desain FigCraft |
| Referensi | `PRD.md`, `TTD.md`, `AGENTS.md` (semua di repo ini) |

---

## Fase 1: MVP (sekarang)

### Scope
- Public web app (PWA) — akses via browser mobile, tanpa instalasi native
- Peta interaktif Leaflet + OpenStreetMap dengan marker POI dan posisi pengguna
- Halaman detail POI: narasi toponimi, galeri gambar, audio guide
- 4 bahasa: Indonesia, Inggris, Mandarin, Jepang
- Akses via QR code fisik: deep link + scanner QR built-in
- Rute wisata: polyline + jarak realtime, walking routes via OpenRouteService (geometry dari backend), rute single POI & multi-POI (nearest neighbor client-side)
- Katalog POI (pencarian + filter kategori) dan progress kunjungan (lokal per perangkat)
- Halaman Tentang: info aplikasi, panduan pengguna, cara kerja, kredit
- Pilihan tema terang/gelap, tersimpan per perangkat
- Backend REST API read-only (Go `net/http`) — 5 endpoint, tanpa autentikasi
- Database PostgreSQL (3 tabel: kategori, poi, narasi)
- Deployment: frontend ke Cloudflare, backend ke Vercel (jalur VPS + Nginx + Docker sebagai opsi migrasi/scale-up)

### Deliverables
| Item | Status |
|------|--------|
| Dokumentasi (PRD, TTD, db-schema, openapi) | ✅ Selesai |
| Desain acuan (FigCraft: 13 layar + komponen + variable tema) | ✅ Selesai |
| Database schema & seed data | ⏳ Belum |
| Backend API (5 endpoint) | ⏳ Belum |
| Frontend: Onboarding (bahasa + izin GPS) | ⏳ Belum |
| Frontend: Beranda (terdekat, progress kunjungan, kategori, rekomendasi) | ⏳ Belum |
| Frontend: Peta (idle, search, bottom drawer) | ⏳ Belum |
| Frontend: Scan QR (izin, ditolak, kamera) | ⏳ Belum |
| Frontend: Spot (katalog + pencarian + filter kategori) | ⏳ Belum |
| Frontend: Detail Situs (narasi, galeri, audio guide) | ⏳ Belum |
| Frontend: Tentang (panduan, cara kerja, bahasa, tema) | ⏳ Belum |
| Frontend: Rute Wisata (polyline + jarak realtime, ORS) | ⏳ Belum |
| Frontend: i18n (4 bahasa) | ⏳ Belum |
| Frontend: PWA manifest & service worker | ⏳ Belum |
| Integrasi konten dari UNSOED (POI, narasi 4 bahasa, gambar, audio) | ⏳ Menunggu data klien |
| Deployment production | ⏳ Belum |

---

## Fase 2: Pasca-MVP (belum terjadwal)

Fitur yang sengaja tidak masuk MVP dan akan dipertimbangkan berdasarkan kebutuhan & pendanaan (butuh Change Request tersendiri — lihat AGENTS.md K-ASK-001):

| Item | Keterangan |
|------|------------|
| CMS Admin Dashboard | UI untuk kelola konten POI, narasi, galeri |
| Object Storage terpisah | Cloudinary/S3 untuk media assets |
| QR Code Generator | Generate QR langsung dari sistem |
| Dashboard Analytics | Tracking kunjungan, grafik, insight |
| Sistem akun/login | Autentikasi wisatawan/admin |
| Offline mode penuh | Caching penuh dengan service worker |
| Aplikasi native Android/iOS | React Native / Flutter |

> Fitur-fitur Fase 2 bukan penolakan permanen — hanya butuh Change Request &
> pendanaan di luar scope MVP (lihat AGENTS.md Section 3).

---

## Keputusan Arsitektur

| Keputusan | Detail |
|-----------|--------|
| Frontend | React + TypeScript + Vite, PWA |
| Peta | Leaflet + OpenStreetMap (gratis, ringan) |
| Routing | OpenRouteService `foot-walking` via backend (`ORS_API_KEY`); nearest neighbor client-side |
| Backend | Go `net/http` standar, REST API read-only (5 endpoint) |
| Database | PostgreSQL (3 tabel: kategori, poi, narasi) |
| Static assets | Deploy bersama frontend (no object storage) |
| Auth | Tidak ada (MVP read-only) |
| Tema | CSS custom properties, terang/gelap, tersimpan per perangkat |
| Hosting FE | Cloudflare (wrangler/static assets) |
| Hosting BE | Vercel (fungsi Go serverless); jalur VPS + Nginx + Docker tersedia |

---

## Kontak

- **Klien**: Tim Peneliti Hibah Riset Toponimi, Universitas Jenderal Soedirman
- **Pengembang**: Tim teknis — lihat `AGENTS.md` untuk konteks lebih lanjut
