# AI Agent Knowledge Base
## Digital Toponymy Heritage Trail — Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 0.1.0 |
| Tanggal | 10 Desember 2026 (terakhir disinkronkan dengan kode) |
| Tujuan | Konteks wajib dibaca AI agent sebelum membantu development |
| Status | Kode rilis `v0.1.1` sudah di `main` (domain `banyumaskotalama.com`); kandidat `v0.1.2` (teks Tentang/atribusi FIB) di branch `fix/about-app-text`; `development` tertinggal 3 commit dari `main` dan di-fast-forward sebelum merge; konten final UNSOED masih menunggu |

---

## 1. Ringkasan Proyek

| ID | Knowledge |
|---|---|
| K-BIZ-001 | Public Web App (PWA) menampilkan info toponimi/sejarah Kota Lama Banyumas ke wisatawan, diakses via scan QR fisik |
| K-BIZ-002 | Klien: Tim Peneliti Hibah Riset Toponimi, Universitas Jenderal Soedirman (UNSOED) |
| K-BIZ-003 | Tahap **rilis 0.1.0** — banyak fitur "ideal" sengaja tidak dikerjakan (lihat Section 3) |
| K-BIZ-004 | Seluruh kode ditulis di repo ini mengikuti keputusan stack di Section 2 |
| K-BIZ-005 | Tidak ada admin/CMS. Konten diintegrasikan developer langsung ke database |

## 2. Tech Stack Final (Wajib Diikuti)

| ID | Layer | Keputusan |
|---|---|---|
| K-STACK-001 | Frontend | React + Vite + TypeScript, PWA |
| K-STACK-002 | Peta | Leaflet + OpenStreetMap (bukan Mapbox/Google Maps) |
| K-STACK-003 | Backend | Go `net/http` standar (`ServeMux`), langsung jadi handler Vercel tanpa adaptor. Read-only **kecuali** like (CR-001) |
| K-STACK-004 | Database | PostgreSQL (managed atau self-hosted, provider fleksibel) |
| K-STACK-005 | Reverse Proxy | Nginx — hanya untuk jalur VPS (opsi migrasi) |
| K-STACK-006 | Static Assets | Dideploy bersama frontend — BUKAN object storage terpisah |
| K-STACK-007 | Hosting Frontend | Vercel (build statis + SPA fallback), free tier — dua project Vercel terpisah dari backend |
| K-STACK-008 | Hosting Backend | Vercel (fungsi Go serverless) — **hybrid**: jalur VPS + Nginx + Docker tersedia untuk migrasi/scale-up |
| K-STACK-009 | Autentikasi | Tidak ada di rilis 0.1.0 |
| K-STACK-010 | i18n | i18n custom ringan (JSON + helper `t()`) — id, en, cn, jp |
| K-STACK-011 | Routing | OpenRouteService (`foot-walking`) via backend; cadangan OSRM public demo (durasi dihitung ulang 4,5 km/jam), terakhir garis lurus. Rute dimulai dari `origin` (posisi pengguna) bila dikirim, jika tidak dari POI pertama. Metadata jarak/waktu per situs dan itinerary memakai ORS Matrix: satu request mengembalikan `origin → semua POI` plus matrix POI→POI (fallback haversine). Kartu kategori dan route bar memakai matrix yang sama; Home tidak memanggil `/rute`, dan `/rute` menyediakan geometry plus fallback metrik route bar. Nearest neighbor tetap client-side |
| K-STACK-012 | Styling | Tailwind v4 dengan CSS custom properties sebagai token desain. Light memakai token FigCraft lama; dark memakai palet colorfor.ai yang dipetakan ke peran yang sama lewat `data-theme` |
| K-STACK-013 | Data fetching | TanStack Query (cache per bahasa, retry, refetch) |

## 3. Keputusan Scope 0.1.0

| ID | Keputusan |
|---|---|
| K-DEC-001 | TIDAK ADA CMS Admin/Dashboard di rilis 0.1.0 |
| K-DEC-002 | TIDAK ADA Object Storage terpisah |
| K-DEC-003 | TIDAK ADA QR Code Generator dalam sistem |
| K-DEC-004 | TIDAK ADA Dashboard Analytics |
| K-DEC-005 | TIDAK ADA sistem akun/login |
| K-DEC-006 | 4 bahasa: id, en, cn, jp (kode negara untuk China/Jepang, sesuai pill di desain) |
| K-DEC-007 | Backend read-only — dikecualikan oleh **CR-001** (disetujui 2026-11-30): `PUT`/`DELETE /api/v1/poi/:identifier/like` + field `like_count`/`liked_by_me`. Endpoint lain tetap GET saja |
| K-DEC-008 | Docker opsional, bukan wajib |
| K-DEC-009 | Fitur Rute Wisata (polyline + jarak realtime) adalah bagian scope 0.1.0 — urutan POI (nearest neighbor) dihitung client-side, geometry rute walking diambil backend dari OpenRouteService |
| K-DEC-010 | **CR-002** (disetujui 2026-12-03): endpoint read-only `GET /api/v1/rute/matrix?origin=lat,lng` menambah 1 path/1 operasi (total 8 path / 9 operasi) untuk metadata jarak/waktu per situs dari ORS Matrix. Tidak menambah tabel, auth, atau dependency |
| K-DEC-011 | **CR-003** (disetujui 2026-12-04): response API-008 diperluas dengan matrix POI→POI (N×N), TTL cache matrix 24 jam, dan Home berhenti memanggil `/rute` untuk kartu kategori. `/rute` menyediakan geometry dan fallback metrik route bar bila matrix tidak tersedia. Tidak menambah path/operasi, tabel, auth, atau dependency |

> **Ekspansi masa depan (belum dibangun):** CMS, auth, dan admin dashboard adalah
> kemungkinan pengembangan setelah rilis 0.1.0 — TIDAK ditolak permanen. Butuh Change
> Request & pendanaan tersendiri (lihat Section 7).

## 4. Skema Data Ringkas

```
kategori(id, nama)
poi(id, identifier[unique slug], nama, kategori_id, latitude, longitude, galeri_urls[], metadata, created_at, updated_at)
narasi(id, poi_id, bahasa[id/en/cn/jp], teks_narasi, audio_url)
poi_like(poi_id FK, visitor_id TEXT, created_at, PRIMARY KEY(poi_id, visitor_id))
```

`like_count` dan `liked_by_me` **bukan kolom** — keduanya turunan query dari `poi_like`
(`like_count` = `count(*)`, `liked_by_me` = keberadaan baris untuk `X-Visitor-Id`).
Seed `0003` berisi like fiktif untuk development, bukan data lapangan UNSOED.

**`poi.galeri_urls` berisi basename gambar (`1-kota-lama-banyumas`), bukan URL.**
Aset WebP dibuat oleh `app/frontend/scripts/generate-images.mjs` (`npm run images`)
ke `public/assets/poi/<identifier>/`: `thumbnails/` (480, grid), `cover/` (400, kartu 1:1),
`carousel-image/` (1200×900, kartu lebar + hero), root (1600, zoom). Nomor 1 = cover,
2..N = isi carousel. `utils/poiImage.ts` + `components/PoiImage.tsx` menyusun path dan
menangani state loading/rusak. Thumbnail di tab Galeri membuka
`components/ImageLightbox.tsx` (file root 1600px, `object-contain`, swipe/panah,
zoom 1×–4×, preload foto tetangga). Sumber crop mentah (±1,9 GB) sengaja di luar repo.

**Terjemahan nama kategori dan nama situs tidak ada di database.** Frontend memakai kamus
i18n `kategori.<slug>` dan `poi.<identifier>` di `src/i18n/*.json` (helper
`utils/kategori.ts`, `utils/siteName.ts`), dengan fallback ke `nama` dari DB bila key
belum ada. Narasi tetap per bahasa di tabel `narasi`. Lihat
`docs/specs/2026-12-06-i18n-dictionary-design.md`.

Tidak ada tabel: `admin_user`, `activity_log`, `analytics_event`, `poi_galeri`, `rute`
(rute wisata dihitung dinamis dari data POI — tidak disimpan sebagai tabel terpisah).
Sumber kebenaran DDL: `app/backend/migrations/0001`–`0004`, pendamping `docs/db-schema.sql`.

## 5. Kontrak API

| Path | Method | Auth / identitas |
|---|---|---|
| `/health` | GET | Tidak perlu |
| `/api/v1/poi` | GET | `X-Visitor-Id` opsional (untuk `liked_by_me`) |
| `/api/v1/poi/:identifier` | GET | `X-Visitor-Id` opsional |
| `/api/v1/poi/:identifier/narasi?lang=` | GET | Tidak perlu |
| `/api/v1/kategori` | GET | Tidak perlu |
| `/api/v1/rute?poi=...&origin=lat,lng` | GET | Tidak perlu |
| `/api/v1/rute/matrix?origin=lat,lng` | GET | Tidak perlu |
| `/api/v1/poi/:identifier/like` | PUT, DELETE | `X-Visitor-Id` wajib (CR-001) |

8 path / 9 operasi. Tidak ada endpoint lain. Tidak ada header Authorization di rilis 0.1.0.
Endpoint rute menerima 2–10 identifier POI, atau 1–10 bila parameter opsional
`origin=lat,lng` (posisi pengguna) dikirim. Geometry diambil backend dari
OpenRouteService dengan `ORS_API_KEY` (fallback OSRM → garis lurus). Endpoint
matrix (CR-002, diperluas CR-003) mengembalikan jarak/waktu jalan kaki
`origin → setiap POI` plus matrix POI→POI dari satu request ORS Matrix; kartu
kategori dan route bar memakai angka yang sama, sedangkan `/rute` hanya
menyediakan geometry. Bila ORS gagal, backend memakai haversine 4,5 km/jam
dan menandai `source: "straight"`. Urutan POI (nearest neighbor) tetap dihitung
client-side. Semua response memakai envelope `{data, meta}` kecuali narasi;
error memakai `{"message":"..."}`.

Contoh identifier: `kota-lama-banyumas`. Path audio runtime:
`/assets/audio/<identifier>/<kode>-<identifier>.mp3` atau `.m4a`.

## 6. Pembagian Tanggung Jawab

| Developer | UNSOED |
|---|---|
| Seluruh pekerjaan teknis (analisis, UI/UX, frontend, backend, database, integrasi konten/bahasa/audio/QR-link, deployment, testing, dokumentasi) | Menyediakan seluruh konten (data POI, koordinat, narasi 4 bahasa, gambar, audio), validasi konten, cetak & pasang QR fisik, domain institusi (jika ada) |

## 7. Kapan Agent Harus Bertanya, Bukan Berasumsi

| ID | Situasi |
|---|---|
| K-ASK-001 | Permintaan fitur di luar Section 3 (CMS, auth, admin, storage, QR generator, analytics) — konfirmasi dulu: apakah ini saatnya ekspansi, atau Change Request yang ditunda? |
| K-ASK-002 | Data konten dari UNSOED belum lengkap tapi diminta implementasi fitur terkait |
| K-ASK-003 | Instruksi yang bertentangan dengan Section 2/3 dokumen ini |

## 8. Dokumen Terkait

| Dokumen | Kapan Dirujuk |
|---|---|
| `docs/specs/` | Design & spec keputusan project ini |
| `docs/PRD.md` | Requirement fungsional detail |
| `docs/TTD.md` | Arsitektur, skema data, kontrak API |
| `docs/db-schema.sql` | DDL siap jalan untuk setup database |
| `docs/openapi.yaml` | Spesifikasi API formal (Postman/Swagger) |
| `docs/roadmap.md` | Status fase & deliverable project |
| `docs/branching.md` | Branch, environment, versi, dan alur rilis |
| `docs/deployment.md` | Runbook Vercel + Neon: project, env, role, migrasi, smoke |
| `docs/plans/` | Rencana implementasi per fase (task atomic, sebagian snapshot) |
| `docs/konten-swap.md` | Prosedur swap konten seed → final UNSOED |
| `docs/dev-states.md` | State pratinjau dev (`?state=` + panel DEV) |
| `content/boundaries/site-boundaries.geojson` | Polygon geofence (satu-satunya layer batas) |

| ID | Ketentuan |
|---|---|
| K-DOC-001 | Spec desain dan rencana implementasi disimpan langsung di `docs/specs/` dan `docs/plans/`. **TIDAK ADA** folder `docs/superpowers/`. Nama file mengikuti pola yang sudah ada. |

Branch kerja aktif: `development` (sudah memuat merge `feat/detail-situs-ui` dan
`feat/image-lightbox` per 6 Desember 2026: Detail Situs sesuai FigCraft, i18n nama
situs/kategori, skeleton + kartu error, panel state dev, lightbox galeri dengan swipe,
zoom, dan animasi; plus `feat/dark-theme` per 7 Desember 2026: light tetap memakai
token FigCraft lama, dark memakai palet colorfor.ai). `main` memuat rilis `v0.1.0` dan
`v0.1.1` (3 commit di atas `development` per 10 Desember 2026).
Test: `go test ./...` dari `app/backend`; `npm test` (40 file / 328 test), `npm run lint`,
`npm run build`, dan `npm run e2e` (Playwright, 2 test) dari `app/frontend` — hijau.
Konfigurasi deploy ada di `app/backend/vercel.json`, `app/frontend/vercel.json`, dan
`.github/workflows/deploy.yml`; folder `deploy/` dan `wrangler.*` tetap tidak ada.
