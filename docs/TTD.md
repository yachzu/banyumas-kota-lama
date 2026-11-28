# Technical Design Document (TTD) — MVP
## Digital Toponymy Heritage Trail — Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 1.0 (MVP) |
| Tanggal | 16 Agustus 2026 |
| Referensi | PRD.md v1.0, AGENTS.md v1.0 |
| Status | Draft |

---

## 1. Ringkasan Arsitektur

```
                    [ Wisatawan — Browser Mobile ]
                                 |
                                 v
                    [ Public Web Application ]
                     React + TypeScript (Vite)
                 PWA + Leaflet + OSM + html5-qrcode
                     (Static assets: gambar, audio)
                     |
                     |-- direct (client-side)
                     v
              [ OSRM public demo ]
               Walking routes, polyline, jarak
               (public demo utk MVP => self-host
                VPS/proxy utk production)
                     |
                     | HTTPS / REST API
                     v
        [ Vercel (Go serverless) — jalur VPS+Nginx+Docker utk migrasi ]
                     |
                     v
               [ Go + Gin — Backend API ]
                     |
                     v
                   [ PostgreSQL ]
```

**Prinsip arsitektur:**
- Public Web Application dan static assets (gambar, audio) di-deploy bersama pada static hosting (Cloudflare).
- **Routing OSRM dihitung client-side** oleh frontend secara langsung ke OSRM public demo — tidak melewati backend. Untuk production, OSRM di-self-host di VPS (dengan proxy jika diperlukan).
- Backend API ditargetkan deploy ke **Vercel** (fungsi Go serverless). **Hybrid setup:** jalur alternatif VPS + **Nginx** reverse proxy di depan Go+Gin (+ Docker) tersedia untuk migrasi/scale-up.
- Database **PostgreSQL** tidak diekspos langsung ke publik — hanya diakses oleh backend.
- **Tidak ada** komponen CMS, Object Storage terpisah, atau QR Code Generator dalam arsitektur ini.

## 2. Technology Stack

| Layer | Teknologi | Catatan |
|---|---|---|
| Frontend | React + Vite + **TypeScript**, PWA | Mobile-first (baseline 360px); desktop sekunder — cukup centered container |
| Peta | Leaflet + OpenStreetMap | Zero-license fee, ringan |
| Scanner QR | **html5-qrcode** | Scanner QR built-in (FR-QR-003) untuk membuka detail POI dari perangkat pengguna |
| Routing | **OSRM** — public demo untuk MVP | Walking routes dihitung client-side (FR-ROUTE-007); tanpa API key. Untuk production: self-host di VPS/proxy |
| Static Assets | Gambar, galeri, audio guide — dideploy **bersama** frontend | Bukan Object Storage terpisah; lazy loading & caching agar tidak membebani initial load |
| Backend | Go + **Gin** (REST API) | net/http native — langsung jadi handler Vercel tanpa adaptor; read-only, resource efisien, cocok untuk serverless maupun VPS low-spec |
| Database | **PostgreSQL** | Managed atau self-hosted, provider fleksibel — tidak terikat provider tertentu |
| Migration | **goose** via `go run ./cmd/migrate up\|down\|status` | Sadar-env (`ACTIVE_DB` profile lokal/Neon); dijalankan manual/deploy step — BUKAN otomatis saat startup (hindari race antar instance serverless) |
| DB Profile | **`ACTIVE_DB`** (`local`/`neon`) + `DATABASE_URL_LOCAL`/`DATABASE_URL_NEON` | `DATABASE_URL` eksplisit (Vercel) menang atas profile |
| Reverse Proxy | **Nginx** | Hanya jalur alternatif (migrasi ke VPS); HTTPS ditangani Vercel/Cloudflare untuk jalur utama |
| Hosting Frontend | Cloudflare (wrangler/static assets) | Free tier selama dalam batas kuota |
| Hosting Backend | **Vercel** (fungsi Go serverless) | Jalur alternatif VPS + Nginx + Docker tersedia untuk migrasi/scale-up |
| Internationalization | i18n custom ringan (JSON + helper `t()`) | Mendukung 4 bahasa: id, en, zh, ja |
| Tema | CSS custom properties + atribut `data-theme` di `<html>` | Terang/gelap, tersimpan di `localStorage`; nilai awal mengikuti `prefers-color-scheme` (FR-APP-006) |

> **Catatan terkait OSRM:** public demo OSRM dipanggil langsung dari frontend tanpa API key — tidak ada exposure credential di arsitektur client-side. Batasan kuota/beban public demo ditoleransi untuk MVP; self-host OSRM di VPS/proxy adalah jalur produksi.

## 3. Skema Data (Database)

Skema **hanya 3 tabel**. Tidak ada tabel `rute`, `admin_user`, `activity_log`, `analytics_event`, `poi_galeri` — galeri disimpan sebagai array path/URL langsung di tabel `poi`, dan rute wisata dihitung dinamis client-side dari data POI, bukan disimpan di tabel terpisah.

```
kategori
├── id (UUID/SERIAL, PK)
├── nama (VARCHAR)

poi
├── id (UUID/SERIAL, PK)
├── identifier (VARCHAR, unique — slug untuk URL/QR, mis. "pendopo-si-panji")
├── nama (VARCHAR)
├── kategori_id (FK -> kategori.id)
├── latitude (DECIMAL)
├── longitude (DECIMAL)
├── galeri_urls (TEXT[] atau JSON — path/URL gambar galeri, bagian dari static assets)
├── metadata (JSON, opsional — untuk data pendukung tambahan)
├── created_at, updated_at (TIMESTAMP)

narasi
├── id (UUID/SERIAL, PK)
├── poi_id (FK -> poi.id)
├── bahasa (ENUM: id / en / zh / ja)
├── teks_narasi (TEXT)
├── audio_url (TEXT — path/URL ke file audio, bagian dari static assets)
```

| ID | Aturan |
|---|---|
| K-DATA-001 | `identifier` pada tabel `poi` HARUS unik dan human-readable (slug), karena inilah yang dipakai kode QR fisik sebagai URL tujuan (mis. `https://domain.id/poi/pendopo-si-panji`) |
| K-DATA-002 | Satu `poi` punya banyak baris `narasi` (satu per bahasa: id/en/zh/ja) |
| K-DATA-003 | Gambar dan audio **tidak disimpan sebagai file di database** — hanya path/URL yang disimpan; file fisik ada di static hosting bersama frontend |
| K-DATA-004 | **Tidak ada tabel rute** — rute wisata (single/multi-POI) dihitung dinamis client-side dari data POI + nearest neighbor, walking routes via OSRM |

## 4. Kontrak API (Read-Only, Tanpa Autentikasi)

| ID | Method | Endpoint | Deskripsi |
|---|---|---|---|
| API-001 | GET | `/api/v1/poi` | List seluruh POI (bisa difilter `?kategori_id=`) |
| API-002 | GET | `/api/v1/poi/:identifier` | Detail satu POI berdasarkan slug/identifier (dipakai dari QR) |
| API-003 | GET | `/api/v1/poi/:identifier/narasi?lang=id\|en\|zh\|ja` | Narasi + audio_url sesuai bahasa. Fallback: bahasa diminta → `en` → `id`; `lang` default `id`; 404 hanya jika POI tidak ada |
| API-004 | GET | `/api/v1/kategori` | Daftar kategori |

> **Envelope & error:** semua response list/detail/kategori ber-envelope `{data, meta}`;
> narasi mengembalikan objek langsung; SEMUA error mengikuti kontrak
> `{"message": "..."}` (400/404/405/429/500/503 — termasuk panic recovery &
> NoRoute/NoMethod). Tidak ada `err.Error()` yang bocor ke client.

> **Catatan tegas:** Tidak ada endpoint `POST/PUT/DELETE` publik maupun admin pada MVP ini (FR-API-005). Tidak ada endpoint khusus rute wisata maupun endpoint pencarian POI terdekat (FR-API-007) — kalkulasi rute dan nearest neighbor seluruhnya dilakukan client-side via OSRM pada frontend. Perubahan data dilakukan langsung di database oleh developer. Tidak ada header Authorization di MVP ini.

### Contoh Response — `GET /api/v1/poi/pendopo-si-panji`
```json
{
  "id": "uuid-atau-integer",
  "identifier": "pendopo-si-panji",
  "nama": "Pendopo Si Panji",
  "kategori": { "id": 1, "nama": "Bangunan Bersejarah" },
  "latitude": -7.4372,
  "longitude": 109.2891,
  "galeri_urls": ["/assets/poi/pendopo-si-panji/1.jpg", "/assets/poi/pendopo-si-panji/2.jpg"]
}
```

### Contoh Response — `GET /api/v1/poi/pendopo-si-panji/narasi?lang=en`
```json
{
  "poi_identifier": "pendopo-si-panji",
  "bahasa": "en",
  "teks_narasi": "Pendopo Si Panji was built in 1866...",
  "audio_url": "/assets/audio/pendopo-si-panji/en.mp3"
}
```

## 5. Keamanan

| ID | Spesifikasi |
|---|---|
| SEC-001 | Seluruh traffic wajib HTTPS |
| SEC-002 | Database TIDAK diekspos ke publik — hanya backend yang punya akses jaringan ke DB |
| SEC-003 | Kredensial database & konfigurasi lain disimpan di environment variables, tidak hardcoded |
| SEC-004 | Validasi input pada seluruh parameter query (`kategori_id`, `lang`, `identifier`) untuk mencegah injection |
| SEC-005 | Rate limiting diterapkan pada seluruh endpoint publik sesuai kebutuhan |
| SEC-006 | Security headers standar (mis. `X-Content-Type-Options`, `X-Frame-Options`) diterapkan pada seluruh response HTTP |
| SEC-007 | OSRM dipanggil dari frontend (client-side) tanpa API key — tidak ada rahasia/credential yang diekspos; pastikan tetap hanya untuk rute walking dan patuhi kuota public demo |

## 6. Deployment

| ID | Spesifikasi |
|---|---|
| DEPLOY-001 | Frontend (React static export) di-deploy ke Cloudflare via **wrangler** (static assets), terintegrasi dengan Git repository untuk deployment otomatis |
| DEPLOY-002 | Backend Go+Gin di-deploy ke **Vercel** sebagai fungsi serverless (rewrites `/health` & `/api/v1/*`) |
| DEPLOY-003 | Jalur migrasi/scale-up: backend dijalankan di VPS sebagai container **Docker** dengan **Nginx** reverse proxy di depan, menangani domain/subdomain API (mis. `api.domain.id`); OSRM juga bisa di-self-host di jalur ini |
| DEPLOY-004 | HTTPS/SSL dikonfigurasi di layer frontend (built-in static hosting) maupun backend (built-in di Vercel; via Nginx + certificate, mis. Let's Encrypt, bila VPS) |
| DEPLOY-005 | Konfigurasi domain didasarkan pada domain institusi (jika ada) atau domain developer untuk produksi, tetap dengan HTTPS terpasang |

## 7. Yang TIDAK Ada di Arsitektur Ini (Penting untuk AI Agent)

| Tidak Ada | Alasan |
|---|---|
| CMS Admin / Dashboard | Konten dikelola langsung via database oleh developer |
| Object Storage terpisah (S3/Cloudinary/dst) | Static assets dideploy bersama frontend |
| QR Code Generator | QR dibuat pihak UNSOED secara eksternal; sistem hanya menyediakan URL/identifier |
| Dashboard Analytics | Tidak ada tracking pengunjung pada MVP ini |
| Sistem login/autentikasi | Tidak ada kebutuhan akun untuk wisatawan maupun admin pada MVP |
| Docker/containerization wajib | Opsional — hanya dipakai di jalur migrasi VPS |
| Tabel `rute` pada database | Rute wisata dihitung dinamis client-side dari data POI |
| Endpoint rute khusus & pencarian POI terdekat | Kalkulasi rute & nearest neighbor dilakukan client-side via OSRM |

## 8. Testing (Ringkas)

| ID | Jenis | Cakupan |
|---|---|---|
| TEST-001 | Functional Testing | Seluruh endpoint API dan fitur frontend (peta, detail POI, bahasa, audio, scanner QR, rute OSRM) |
| TEST-002 | Integration Testing | Alur frontend → backend → database; serta frontend → OSRM (rute client-side) |
| TEST-003 | Responsive Testing | Tampilan di berbagai ukuran layar mobile |
| TEST-004 | Production Deployment Check | Smoke test setelah deploy: domain, HTTPS, endpoint API aktif, OSRM dapat dijangkau dari frontend |

## 9. Dokumentasi Serah Terima

Deliverable dokumentasi mencakup: arsitektur sistem, dokumentasi API (`openapi.yaml`), dokumentasi database (`db-schema.sql`), dokumentasi deployment, dan panduan pemeliharaan dasar (bukan CMS user manual, karena tidak ada CMS).