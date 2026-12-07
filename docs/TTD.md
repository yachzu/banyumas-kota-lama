# Technical Design Document (TTD)
## Digital Toponymy Heritage Trail — Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 0.1.0 |
| Tanggal | 16 Agustus 2026 (disinkronkan 6 Desember 2026) |
| Referensi | PRD.md v0.1.0, AGENTS.md v0.1.0 |
| Status | Implemented — rilis 0.1.0 + penyempurnaan Detail Situs/i18n/lightbox/dark theme sudah di `development` (merge 6–7 Des 2026); konfigurasi deploy Vercel/Neon siap, menunggu kredensial, deployment, & konten final UNSOED |

---

## 1. Ringkasan Arsitektur

```
                    [ Wisatawan — Browser Mobile ]
                                 |
                                 v
                    [ Public Web Application ]
                     React + TypeScript (Vite)
                 PWA + Leaflet + OSM + html5-qrcode
                 Tailwind v4 + TanStack Query
                     (Static assets: gambar, audio)
                     |
                     | HTTPS / REST API
                     v
       [ Vercel (Go net/http serverless) — VPS+Nginx+Docker utk migrasi ]
                     |
                     v
              [ Go net/http + ServeMux ]
             middleware: CORS, rate limit,
             security headers, logging,
             recovery (panic + stack)
                     |
            ----------+----------
            |                   |
            v                   v
      [ PostgreSQL ]    [ OpenRouteService ]
      4 tabel             directions + matrix / ORS_API_KEY
      (term. poi_like)    fallback OSRM → garis lurus / haversine
```

**Prinsip arsitektur:**
- Public Web Application dan static assets (gambar, audio) di-deploy bersama pada Vercel (static build + SPA fallback).
- **Urutan rute (nearest neighbor) dihitung client-side** dari posisi pengguna; koordinat itu dikirim sebagai `origin` agar geometry dimulai dari pengguna. Geometry walking diambil backend dari OpenRouteService profil `foot-walking` memakai `ORS_API_KEY`. API key tidak pernah dikirim ke browser.
- **Metadata jarak/waktu per situs dan itinerary** diambil dari satu request ORS Matrix: `pois` berisi `origin → semua POI`, `matrix` berisi jarak/waktu antar-POI. Header kartu kategori dan route bar memakai matrix yang sama untuk `origin` snapshot, sehingga total dan jarak kumulatifnya identik; Home tidak memanggil `/rute`, dan `/rute` menyediakan geometry plus fallback metrik route bar bila matrix tidak tersedia. Bila matrix gagal, backend menghitung haversine 4,5 km/jam untuk seluruh matriks dan menandai `source: "straight"` — frontend menampilkan `≈` hanya untuk data fallback ini.
- Backend API di-deploy ke **Vercel** (fungsi Go serverless). **Hybrid setup:** jalur alternatif VPS + **Nginx** reverse proxy di depan Go `net/http` (+ Docker) tersedia untuk migrasi/scale-up. Konfigurasi ada di `app/backend/vercel.json` (rewrites `/health` dan `/api/v1/*`), deploy dijalankan `.github/workflows/deploy.yml` pada tag `v*`.
- Backend bersifat read-only **kecuali** like anonim (CR-001): `PUT`/`DELETE /api/v1/poi/:identifier/like` memakai `X-Visitor-Id`, tanpa auth. `like_count`/`liked_by_me` adalah hasil query, bukan kolom tersimpan.
- Database **PostgreSQL** tidak diekspos langsung ke publik — hanya diakses oleh backend.
- **Tidak ada** komponen CMS, Object Storage terpisah, atau QR Code Generator dalam arsitektur ini.
- State peta disimpan di URL agar tahan refresh/back: `?poi=<id>` (drawer situs), `?poi=<id>&route=1` (navigasi satu situs), `?poi=a,b,c` (rute kategori), `&view=<id>` saat drawer menampilkan situs lain di tengah rute, dan `&origin=lat,lng` sebagai snapshot titik awal rute kategori dari Beranda.

## 2. Technology Stack

| Layer | Teknologi | Catatan |
|---|---|---|
| Frontend | React + Vite + **TypeScript**, PWA | Mobile-first (baseline 360px); desktop sekunder — cukup centered container |
| Peta | Leaflet + OpenStreetMap | Zero-license fee, ringan |
| Scanner QR | **html5-qrcode** | Scanner QR built-in (FR-QR-003) untuk membuka detail POI dari perangkat pengguna |
| Routing | **OpenRouteService** `foot-walking` via backend | `ORS_API_KEY` hanya di server; kuota Standard Directions 2.000/hari dan Matrix 500/hari. Fallback: OSRM public demo (geometry mengikuti jalan, durasi dihitung ulang 4,5 km/jam) lalu garis lurus; matrix jatuh ke haversine |
| Static Assets | Gambar, galeri, audio guide — dideploy **bersama** frontend | Bukan Object Storage terpisah; lazy loading & caching agar tidak membebani initial load |
| Content Source | `content/<identifier>/narasi/*.md` | Sumber narasi untuk seed; tidak di-serve ke publik |
| Backend | Go **`net/http`** standar (`ServeMux`) | Langsung jadi handler Vercel tanpa adaptor; read-only + like (CR-001), tanpa dependency framework |
| Styling | **Tailwind v4** + CSS custom properties | Light memakai token FigCraft lama; dark memakai palet colorfor.ai yang dipetakan ke peran yang sama; tema lewat `data-theme` |
| Data fetching | **TanStack Query** | Cache per bahasa, retry, refetch saat kembali ke halaman |
| Database | **PostgreSQL** | Managed atau self-hosted, provider fleksibel — tidak terikat provider tertentu |
| Migration | **goose** via `go run ./cmd/migrate up\|down\|status` | Sadar-env (`ACTIVE_DB` profile lokal/Neon); dijalankan manual/deploy step — BUKAN otomatis saat startup (hindari race antar instance serverless) |
| DB Profile | **`ACTIVE_DB`** (`local`/`neon`) + `DATABASE_URL_LOCAL`/`DATABASE_URL_NEON` | `DATABASE_URL` eksplisit (Vercel) menang atas profile |
| Reverse Proxy | **Nginx** | Hanya jalur alternatif (migrasi ke VPS); HTTPS ditangani Vercel untuk jalur utama |
| Hosting Frontend | Vercel (static build + SPA fallback) | Free tier selama dalam batas kuota |
| Hosting Backend | **Vercel** (fungsi Go serverless) | Jalur alternatif VPS + Nginx + Docker tersedia untuk migrasi/scale-up |
| Internationalization | i18n custom ringan (JSON + helper `t()`) | Mendukung 4 bahasa: id, en, cn, jp |
| Tema | CSS custom properties + atribut `data-theme` di `<html>` | Terang memakai token FigCraft, gelap memakai palet colorfor.ai; tersimpan di `localStorage`; nilai awal mengikuti `prefers-color-scheme` (FR-APP-006) |

> **Catatan terkait routing:** host ORS yang dipakai adalah `api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson` (host lama sudah dihapus). Cadangannya adalah OSRM public demo — hanya profil `driving`, jadi geometry-nya dipakai tetapi durasinya dihitung ulang 4,5 km/jam. Jika keduanya gagal, backend mengembalikan garis lurus. Frontend memilih label dari `data.source`. Endpoint matrix memakai host yang sama dengan path `.../v2/matrix/foot-walking`; response memuat `pois` (origin→POI) dan `matrix` (POI→POI). Hasil ORS di-cache 24 jam (rute juga) dan hanya hasil ORS yang di-cache; fallback OSRM/garis lurus pada rute serta fallback matrix tidak di-cache agar permintaan berikutnya mencoba ORS lagi. Cache per proses dibatasi 1024 entri. Kunci cache membulatkan `origin` ke 3 desimal (~100 m) dan frontend memakai pembulatan yang sama, sehingga getaran GPS tidak memicu request ORS baru.

### 2.1 Frontend — Rute, State, dan i18n

**Rute SPA** (`src/App.tsx`): `/onboarding`, `/home`, `/map`, `/scan`, `/spot`, `/about`,
`/poi/:identifier`, dan fallback `*` → `/home`. Semua rute kecuali `/` dan `/onboarding`
berada di satu layout route yang dibungkus `OnboardingGate` — kunjungan pertama dari URL
mana pun (QR atau deep link) masuk onboarding dulu, lalu lanjut ke target lewat router state.
Hanya `MapPage` dan `ScanPage` yang lazy; keduanya punya fallback Suspense per-route
(`MapSkeleton`, `ScanSkeleton`) agar layout tidak melompat. `DetailSkeleton` dipakai `PoiDetailPage` saat
fetch POI; Home mem-prefetch chunk peta 1,5 detik setelah mount kecuali
`save-data`/`2G`. Skeleton berbagi satu blok `components/Skeleton.tsx`.

**i18n**: empat berkas `src/i18n/{id,en,cn,jp}.json` (165 key), helper `t()` di
`I18nProvider` (di-memoize per bahasa). Test `src/i18n/i18n.test.ts` menjaga paritas key,
nilai kosong, dan placeholder antar bahasa. Selain label UI, dua kamus konten tinggal di
frontend — `kategori.<slug>` dan `poi.<identifier>` — dengan fallback ke `nama` database
(lihat `docs/specs/2026-12-06-i18n-dictionary-design.md`). Judul aplikasi juga mengikuti
bahasa (`about.appTitle`); nama Latin tetap di `<title>`, manifest PWA, dan materi QR.

**State loading/error**: `api/errors.ts` memetakan kegagalan ke `network`/`server`/`generic`;
`components/ErrorCard.tsx` dipakai Home, Spot, Detail, dan Map (overlay) dengan tombol
"Coba lagi" → `refetch`. Detail membedakan 404 (pesan "tidak ditemukan", tanpa retry).
Audio memakai `components/AudioButton.tsx` yang sama di kartu Detail dan drawer Peta; bila
`audio_url` kosong atau media gagal dimuat, tombol nonaktif dan bergaris silang tanpa
menghilangkan kartu.

**Pratinjau dev**: `?state=` diintervensi `api/client.ts` (khusus `import.meta.env.DEV`)
untuk `loading`, `slow`, `empty`, `network`, `server`, `generic`; Map/Scan punya state
halaman sendiri. Panel `components/DevStatePanel.tsx` (chip "DEV") menulis parameter tanpa
menghapus parameter lain. Daftar lengkap: `docs/dev-states.md`.

**Kunjungan**: `visited` hanya ditulis `useGeofence` setelah dwell di dalam polygon; membuka
Detail Situs tidak menandai kunjungan (PRD FR-VISIT-001).

## 3. Skema Data (Database)

Skema **4 tabel**: `kategori`, `poi`, `narasi`, `poi_like`. Tidak ada tabel `rute`, `admin_user`, `activity_log`, `analytics_event`, `poi_galeri`, atau `poi_like_count` — galeri disimpan sebagai array path/URL langsung di tabel `poi`; rute wisata dihitung dinamis client-side dari data POI; `like_count`/`liked_by_me` adalah turunan query dari `poi_like`. Sumber kebenaran DDL: `app/backend/migrations/0001`–`0004`, pendamping `docs/db-schema.sql`.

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
├── galeri_urls (TEXT[] — basename gambar, mis. "1-kota-lama-banyumas"; path disusun frontend)
├── metadata (JSON, opsional — untuk data pendukung tambahan)
├── created_at, updated_at (TIMESTAMP)

narasi
├── id (UUID/SERIAL, PK)
├── poi_id (FK -> poi.id)
├── bahasa (ENUM: id / en / cn / jp)
├── teks_narasi (TEXT)
├── audio_url (TEXT — path/URL ke file audio, bagian dari static assets)

poi_like
├── poi_id (FK -> poi.id, ON DELETE CASCADE)
├── visitor_id (TEXT — UUID anonim dari X-Visitor-Id)
├── created_at (TIMESTAMPTZ)
├── PRIMARY KEY (poi_id, visitor_id)
```

| ID | Aturan |
|---|---|
| K-DATA-001 | `identifier` pada tabel `poi` HARUS unik dan human-readable (slug), karena inilah yang dipakai kode QR fisik sebagai URL tujuan (mis. `https://domain.id/poi/pendopo-si-panji`) |
| K-DATA-002 | Satu `poi` punya banyak baris `narasi` (satu per bahasa: id/en/cn/jp) |
| K-DATA-003 | Gambar dan audio **tidak disimpan sebagai file di database** — hanya path/URL yang disimpan; file fisik ada di static hosting bersama frontend |
| K-DATA-004 | **Tidak ada tabel rute** — urutan POI dihitung client-side (nearest neighbor), geometry walking diambil backend dari OpenRouteService |
| K-DATA-005 | `poi_like` menyimpan satu baris per pasangan (poi, visitor); seed `0003` berisi like fiktif untuk development, bukan data lapangan UNSOED |
| K-DATA-006 | `like_count` = `count(*)` dari `poi_like` per POI; `liked_by_me` = EXISTS untuk `X-Visitor-Id` yang dikirim (atau `false` bila tidak ada header). Keduanya tidak disimpan sebagai kolom |

## 4. Kontrak API (Tanpa Autentikasi; CR-001 menambah endpoint like, CR-002 menambah matrix)

| ID | Method | Endpoint | Deskripsi |
|---|---|---|---|
| API-000 | GET | `/health` | Health check + ping database; `200 {"status":"ok"}`, `503 {"status":"starting"}` saat DB belum siap, `503 {"status":"error"}` saat ping gagal (tanpa envelope) |
| API-001 | GET | `/api/v1/poi` | List seluruh POI (bisa difilter `?kategori_id=`) |
| API-002 | GET | `/api/v1/poi/:identifier` | Detail satu POI berdasarkan slug/identifier (dipakai dari QR) |
| API-003 | GET | `/api/v1/poi/:identifier/narasi?lang=id\|en\|cn\|jp` | Narasi + audio_url sesuai bahasa. Fallback: bahasa diminta → `en` → `id`; `lang` default `id`; 404 hanya jika POI tidak ada |
| API-004 | GET | `/api/v1/kategori` | Daftar kategori |
| API-005 | GET | `/api/v1/rute?poi=<id1>,<id2>,...&origin=<lat>,<lng>` | Geometry rute walking. `poi` 2–10 identifier tanpa duplikat; bila `origin` (posisi pengguna, opsional) dikirim, 1–10 identifier sudah cukup dan rute dimulai dari `origin`. Rantai: ORS `foot-walking` (8 s) → OSRM public demo (5 s, durasi dihitung ulang 4,5 km/jam) → garis lurus. `data.source` = `ors`/`osrm`/`straight`, `data.fallback` = `true` kecuali `ors`; `data.stop_distances_m` berisi jarak kumulatif dari awal rute ke tiap POI (dihitung dari geometri yang sama); cache TTL 24 jam **hanya untuk `source: "ors"`** dengan kunci `origin` dibulatkan 3 desimal (~100 m); hasil OSRM/garis lurus tidak di-cache |
| API-006 | PUT | `/api/v1/poi/:identifier/like` | Menyukai POI. Wajib header `X-Visitor-Id` (UUID anonim). Idempoten. Respons `{data:{liked, like_count}, meta}` |
| API-007 | DELETE | `/api/v1/poi/:identifier/like` | Membatalkan like. Header `X-Visitor-Id` wajib. Respons sama dengan API-006 |
| API-008 | GET | `/api/v1/rute/matrix?origin=<lat>,<lng>` | Jarak/waktu jalan kaki dari `origin` ke **setiap** POI (`pois`) sekaligus matrix antar-POI (`matrix.distance_m`/`matrix.duration_s`, N×N) dalam satu request ORS Matrix. `origin` wajib dan tervalidasi. Response `{data:{pois:[{identifier,distance_m,duration_s}],matrix:{identifiers,distance_m,duration_s},source},meta}`; `source` = `ors`/`straight`. Bila ORS gagal, backend memakai haversine 4,5 km/jam untuk seluruh matriks. Cache TTL 24 jam untuk hasil ORS dengan kunci `origin` 3 desimal (~100 m, sama dengan API-005); fallback tidak di-cache. Kuota ORS Standard: Directions 2.000/hari, Matrix 500/hari |

> **CR-001:** kontrak read-only dimodifikasi hanya untuk API-006/007 dan field
> `like_count`/`liked_by_me` pada API-001/002. `liked_by_me` dihitung dari header
> `X-Visitor-Id` bila dikirim, jika tidak `false`. Tidak ada autentikasi.

> **CR-002:** menambah API-008 (matrix) agar card, drawer, dan header kategori
> memakai jarak/waktu jalan kaki yang konsisten tanpa N+1 request. Endpoint tetap
> GET/read-only; tidak menambah tabel atau dependency. Detail desain:
> `docs/specs/2026-12-03-walk-matrix-design.md`.

> **CR-003:** memperluas response API-008 dengan matrix POI→POI dan menaikkan
> TTL cache matrix menjadi 24 jam. Home berhenti memanggil `/rute` untuk kartu
> kategori; `/rute` hanya menyediakan geometry. Path/operasi tetap 8/9, tanpa
> tabel/auth/dependency baru. Detail desain:
> `docs/specs/2026-12-04-matrix-nxn-design.md`.

> **Envelope & error:** semua response list/detail/kategori/rute ber-envelope `{data, meta}`;
> narasi mengembalikan objek langsung; SEMUA error mengikuti kontrak
> `{"message": "..."}` (400/404/405/429/500/503 — termasuk panic recovery &
> NoRoute/NoMethod). Tidak ada `err.Error()` yang bocor ke client.

> **Catatan tegas:** Tidak ada endpoint `POST/PUT/DELETE` publik maupun admin pada rilis 0.1.0 ini (FR-API-005), **kecuali API-006/007 (CR-001)**. Endpoint rute bersifat read-only (FR-API-007); backend hanya mengambil geometry, tidak menentukan urutan POI. Tidak ada endpoint pencarian POI terdekat (FR-API-008) — nearest neighbor dihitung client-side. Perubahan data konten dilakukan langsung di database oleh developer. Tidak ada header Authorization di rilis 0.1.0 ini.

> **Rate limit:** 60 request/menit per visitor (`X-Visitor-Id` valid) dan
> 600 request/menit per alamat IP (10×) saat visitor valid; tanpa visitor valid
> hanya bucket `anon-ip` 60/menit, sehingga traffic anonim tidak menurunkan
> limit IP untuk visitor. `/health` dikecualikan. `TRUST_PROXY=true` membuat IP
> diambil dari hop **paling kanan** `X-Forwarded-For`/`X-Real-IP` (alamat yang
> dilihat proxy), dan `TRUST_PROXY_CIDRS` (mis. `10.0.0.0/8,172.16.0.0/12`)
> memverifikasi peer serta melewati hop proxy tepercaya. Aktifkan hanya bila
> backend tidak dapat diakses publik dan proxy menimpa/menambahkan header
> dengan benar. Dapat diubah lewat env `RATE_LIMIT_PER_MIN`. Map bucket
> dibatasi 4096 entri; sweep kedaluwarsa maksimal sekali per menit. Karena
> `X-Visitor-Id` dibuat klien, limit ini bukan anti-abuse penuh: klien yang
> merotasi id dari banyak IP tetap bisa memakai kuota ORS. Diterima untuk rilis 0.1.0;
> penguatan butuh identitas terverifikasi atau limit tambahan di edge.

> **Risiko yang diterima (CR-001):** identitas like bersifat anonim (`X-Visitor-Id` dari perangkat), jadi pengguna dapat membuat visitor baru untuk menaikkan `like_count`, atau memakai id seed yang diketahui untuk menurunkannya. Rate limit per `X-Visitor-Id` hanya membatasi satu identitas dan **bukan anti-manipulasi**: klien dapat merotasi id untuk menambah like atau memakai kuota ORS. Ini diterima untuk rilis 0.1.0 karena tidak ada akun dan tidak ada analytics; proteksi berbasis akun/tanda tangan visitor perlu Change Request tersendiri bila peringkat popularitas harus anti-manipulasi.

### Contoh Response — `GET /api/v1/poi/pendopo-si-panji`
```json
{
  "id": "uuid-atau-integer",
  "identifier": "pendopo-si-panji",
  "nama": "Pendopo Si Panji",
  "kategori": { "id": 1, "nama": "Bangunan Bersejarah" },
  "latitude": -7.4372,
  "longitude": 109.2891,
  "galeri_urls": ["1-pendopo-si-panji", "2-pendopo-si-panji"],
  "like_count": 0,
  "liked_by_me": false
}
```

> `galeri_urls` berisi basename, bukan URL. Frontend menyusun empat varian WebP
> dari `identifier` + basename (`utils/poiImage.ts`, `components/PoiImage.tsx`):
> `thumbnails/` (grid), `cover/` (kartu 1:1), `carousel-image/` (kartu lebar + hero),
> root (zoom). Lihat `docs/konten-swap.md` untuk pipeline aset.

### Contoh Response — `GET /api/v1/poi/pendopo-si-panji/narasi?lang=en`
```json
{
  "poi_identifier": "pendopo-si-panji",
  "bahasa": "en",
  "teks_narasi": "Pendopo Si Panji was built in 1866...",
  "audio_url": "/assets/audio/pendopo-si-panji/en-pendopo-si-panji.mp3"
}
```

> Path audio mengikuti pola nyata `/assets/audio/<identifier>/<kode>-<identifier>.mp3`
> (atau `.m4a`). Seluruh 48 narasi sudah memiliki file TTS sementara; audio narator
> asli UNSOED belum tersedia.

## 5. Keamanan

| ID | Spesifikasi |
|---|---|
| SEC-001 | Seluruh traffic wajib HTTPS |
| SEC-002 | Database TIDAK diekspos ke publik — hanya backend yang punya akses jaringan ke DB |
| SEC-003 | Kredensial database & konfigurasi lain disimpan di environment variables, tidak hardcoded |
| SEC-004 | Validasi input pada seluruh parameter query (`kategori_id`, `lang`, `identifier`) untuk mencegah injection |
| SEC-005 | Rate limiting diterapkan pada seluruh endpoint publik sesuai kebutuhan |
| SEC-006 | Security headers standar (mis. `X-Content-Type-Options`, `X-Frame-Options`) diterapkan pada seluruh response HTTP |
| SEC-007 | `ORS_API_KEY` hanya tersimpan di lingkungan backend dan tidak pernah dikirim ke frontend. Endpoint rute memakai rate limit yang sama dengan endpoint lain; kuota ORS dipantau lewat header `x-ratelimit-*`. OSRM demo dipanggil hanya sebagai cadangan dan tidak boleh diandalkan sebagai layanan utama |

## 6. Deployment

| ID | Spesifikasi |
|---|---|
| DEPLOY-001 | Frontend (React static build) di-deploy ke **Vercel** (static + SPA fallback), project terpisah dari backend; `VITE_API_BASE_URL` menunjuk domain backend dan `ALLOWED_ORIGINS` backend mencantumkan domain frontend |
| DEPLOY-002 | Backend Go `net/http` di-deploy ke **Vercel** sebagai fungsi serverless (`app/backend`, rewrites `/health` & `/api/v1/*`); `ORS_API_KEY` diset sebagai env var rahasia |
| DEPLOY-003 | Jalur migrasi/scale-up: backend dijalankan di VPS sebagai container **Docker** dengan **Nginx** reverse proxy di depan, menangani domain/subdomain API (mis. `api.domain.id`); ORS self-host bisa dipertimbangkan di jalur ini |
| DEPLOY-004 | HTTPS/SSL dikonfigurasi di layer frontend (built-in static hosting) maupun backend (built-in di Vercel; via Nginx + certificate, mis. Let's Encrypt, bila VPS) |
| DEPLOY-005 | Konfigurasi domain didasarkan pada domain institusi (jika ada) atau domain developer untuk produksi, tetap dengan HTTPS terpasang |
| DEPLOY-006 | `http.Server` memakai `ReadHeaderTimeout` 5 s, `WriteTimeout` 30 s, dan `IdleTimeout` 60 s; request log dan panic stack ditulis via `log/slog` |

## 7. Yang TIDAK Ada di Arsitektur Ini (Penting untuk AI Agent)

| Tidak Ada | Alasan |
|---|---|
| CMS Admin / Dashboard | Konten dikelola langsung via database oleh developer |
| Object Storage terpisah (S3/Cloudinary/dst) | Static assets dideploy bersama frontend |
| QR Code Generator | QR dibuat pihak UNSOED secara eksternal; sistem hanya menyediakan URL/identifier |
| Dashboard Analytics | Tidak ada tracking pengunjung pada rilis 0.1.0 ini |
| Sistem login/autentikasi | Tidak ada kebutuhan akun untuk wisatawan maupun admin pada rilis 0.1.0 |
| Docker/containerization wajib | Opsional — hanya dipakai di jalur migrasi VPS |
| Tabel `rute` pada database | Rute wisata dihitung dinamis client-side dari data POI |
| Endpoint pencarian POI terdekat | Nearest neighbor dihitung client-side; endpoint rute hanya mengambil geometry |
| API key ORS di frontend | Key hanya di backend; frontend tidak pernah menerima kredensial |

## 8. Testing (Ringkas)

| ID | Jenis | Cakupan |
|---|---|---|
| TEST-001 | Functional Testing | Seluruh 8 path / 9 operasi API (`GET /health`, 6 GET, `PUT`/`DELETE like`) dan fitur frontend (peta, detail POI, bahasa, audio, scanner QR, rute, matrix jarak, geofence, like) |
| TEST-002 | Integration Testing | Alur frontend → backend → database; mock 3 skenario rute: ORS sukses, ORS gagal→OSRM sukses (durasi dihitung ulang), keduanya gagal→garis lurus; matrix: ORS sukses dan fallback haversine |
| TEST-003 | Responsive Testing | Tampilan di berbagai ukuran layar mobile |
| TEST-004 | Production Deployment Check | Smoke test setelah deploy: domain, HTTPS, 8 path aktif, ORS directions & matrix dapat dijangkau dari backend |
| TEST-005 | Otomatis (saat ini) | `go test ./...` dari `app/backend`; `npm test` (40 file / 328 test), `npm run lint`, `npm run build`, `npm run e2e` (2 test Playwright) dari `app/frontend` — hijau di `development`. Cakupan frontend termasuk paritas i18n, detail (carousel, audio *unavailable*, metadata, error), skeleton, drag rail Home, lightbox, dan state dev. GitHub Actions menjalankan backend dengan service Postgres + migrasi (`go test -count=1`, `-race`), job frontend, dan job E2E Chromium |

> Playwright smoke E2E ada di `app/frontend/e2e/` dan berjalan di CI. TEST-003 masih
> manual dan TEST-004 (smoke produksi) dijalankan setelah deploy lewat workflow.

## 9. Dokumentasi Serah Terima

Deliverable dokumentasi mencakup: arsitektur sistem, dokumentasi API (`openapi.yaml`), dokumentasi database (`db-schema.sql`), dokumentasi deployment, dan panduan pemeliharaan dasar (bukan CMS user manual, karena tidak ada CMS).