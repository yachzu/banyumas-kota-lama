# Audit End-to-End — Digital Toponymy Heritage Trail Kota Lama Banyumas

| Field | Detail |
|---|---|
| Tanggal audit | 2026-12-04 |
| Snapshot kode | `166edab` (branch `development`) |
| Cakupan | Docs, backend Go, frontend React, migration/seed, aset, dan uji runtime terarah |
| Status | Seluruh High, Medium, review R1–R4, dan Low L1–L9 selesai (L2/L5 diterima); merge ke `development` = `0833277` |
| Metode | Review statis + uji runtime terarah; bukan load test, uji perangkat nyata, atau audit CVE dependency |
| Dokumen terkait | `docs/PRD.md`, `docs/TTD.md`, `docs/openapi.yaml`, `docs/db-schema.sql`, `AGENTS.md` |

## 1. Ringkasan Eksekutif

- Tidak ada temuan **Critical** seperti RCE, SQL injection, kebocoran secret, atau kehilangan data. Query SQL sudah parameterized dan `ORS_API_KEY` tetap di server.
- Audit menemukan **8 High**, **13 Medium**, dan **9 Low**. H1–H3 dan H5–H8, seluruh Medium (M1–M13), serta Low L1, L3, L4, L6–L9 sudah diremediasi; H4 sebagian (health masih liveness-only); L2 dan L5 diterima dengan alasan tertulis.
- Temuan paling berdampak sebelum perbaikan: **FR-QR-002 (Must Have) tidak terpenuhi**, endpoint rute bisa **500 atau diam-diam membuang POI**, dan skema database mengizinkan `NULL` yang tidak ditangani kode.
- Dokumen dan kode cukup dekat. Drift utama ada pada **galeri detail**, **ikon PWA**, **error contract OpenAPI**, dan **cakupan test**.
- Test suite saat snapshot hijau: `go test -count=1 ./...`, `npm test` (153 test), `npm run lint`.

## 2. Bukti Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `go test -count=1 ./...` (dengan DB lokal) | Semua package yang punya test `ok`; package tanpa test `[no test files]` |
| `npm test` | 22 file, 153 test passed |
| `npm run lint` | Bersih (oxlint tanpa error) |
| `git status` | Bersih di `166edab` |
| Paritas i18n | id/en/cn/jp memiliki key identik |
| Seed audio | 48 referensi, semua file ada; satu file `.original.mp3` tidak dipakai |
| `content/coordinates.json` | Cocok dengan 12 POI seed |
| Boundary | `content/boundaries/site-boundaries.geojson` identik dengan salinan `public/` |
| OSRM public demo | Merespons 200 untuk profil `foot` dan `driving` |
| ORS | Host merespons 401 tanpa API key (sesuai harapan) |

Uji HTTP langsung terhadap server lokal sebelum perbaikan rute:

| Request | Status | `stop_distances_m` |
|---|---:|---:|
| `poi=kota-lama-banyumas,tidak-ada-poi` | **500** | — |
| `poi=kota-lama-banyumas,tidak-ada-poi&origin=-7.521,109.294` | **200** | **1** |
| `poi=kota-lama-banyumas,%20museum-wayang-sendang-mas` | **500** | — |
| `poi=kota-lama-banyumas,%20museum-wayang-sendang-mas&origin=...` | **200** | **1** |
| `poi=kota-lama-banyumas,museum-wayang-sendang-mas&origin=...` | 200 | 2 |

## 3. Temuan High

### H1 — FR-QR-002 belum terpenuhi: onboarding tidak melanjutkan ke POI hasil scan

**Status: Selesai (`887a8f0`).**

**Lokasi:** `app/frontend/src/App.tsx`, `app/frontend/src/pages/OnboardingPage.tsx`, `docs/PRD.md`.

`/poi/:identifier` adalah route biasa tanpa guard onboarding. `OnboardingPage` selalu `navigate('/home')` dan tidak menyimpan target. Akibatnya scan QR pertama kali langsung membuka detail tanpa onboarding, sedangkan masuk lewat `/` lalu onboarding menghilangkan POI yang dipindai.

**Perbaikan:** `OnboardingGate` menyimpan `pathname + search` di router state; onboarding memvalidasi target dan kembali ke sana; tombol **Mulai jelajah** memicu prompt GPS dan navigasi baru berjalan setelah allow/deny/no-answer (timeout 15 s); `GeoProvider` tidak memulai `watchPosition` untuk first-time visitor sebelum diminta. Test: `OnboardingGate.test.tsx`, `OnboardingPage.test.tsx`, `useGeolocation.test.tsx`.

**Sisa:** alur `navigate(-1)` dari deep link masih bisa keluar aplikasi (L6).

### H2 — Endpoint rute: POI hilang menghasilkan 500, dan bisa dibuang diam-diam

**Status: Selesai (`54f036b`).**

**Lokasi:** `app/backend/internal/handlers/handlers.go`, `app/backend/internal/repositories/repositories.go`.

Dua bug bertumpuk:

1. Loop validasi melakukan `id = strings.TrimSpace(id)` pada copy, tetapi slice asli tetap dikirim ke `route.Build`, sehingga `poi=a,%20b` lolos validasi tetapi gagal lookup.
2. `Positions` memakai `JOIN poi`, sehingga identifier yang tidak ada hilang dari hasil. Tanpa `origin`, error yang keluar generik dan handler memetakan ke **500**; dengan `origin`, `minPoints=1` membuat rute tetap **200** meski satu situs hilang.

**Perbaikan:** helper `parseRouteIDs` menghasilkan slice yang sudah di-trim dan menolak kosong/duplikat; `Positions` membandingkan jumlah hasil dengan jumlah identifier dan mengembalikan `ErrNotFound`; handler memetakan ke **404**. Test: `TestParseRouteIDs`, `TestGetRuteMissingPOI404`, `TestPositionsMissingIdentifier`.

### H3 — Skema mengizinkan `NULL`, kode scan ke tipe non-null

**Status: Selesai (`043c898`).**

**Lokasi:** `app/backend/migrations/0001_initial_schema.sql`, `app/backend/internal/repositories/repositories.go`.

Skema mengizinkan `kategori_id`, `latitude`, `longitude`, dan `teks_narasi` bernilai `NULL`. Kode men-scan ke `int`, `float64`, dan `string` biasa. Satu baris buruk dapat membuat `GET /api/v1/poi`, detail, atau narasi mengembalikan 500.

**Perbaikan:** migration `0004_required_columns.sql` menjadikan keempat kolom `NOT NULL`; FK kategori berubah dari `ON DELETE SET NULL` menjadi `ON DELETE RESTRICT`; `docs/db-schema.sql` dan referensi migrasi diperbarui. Test: `TestRequiredColumnsNotNull`.

### H4 — Inisialisasi DB hanya sekali; kegagalan transient membuat instance health-only permanen

**Status: Sebagian selesai (`fac7522`).**

**Lokasi:** `app/backend/api/index.go`, `app/backend/cmd/server/main.go`, `app/backend/internal/server/server.go`.

Sebelumnya `sync.Once` menyimpan hasil `db.Open()` termasuk kegagalan. Jika DB down saat cold start, instance Vercel tidak pernah mencoba lagi; di VPS, DB hanya dibuka sekali saat start.

**Perbaikan:** `server.NewLazy` mencoba membuka DB pada request berikutnya setelah gagal dan menyimpan hasil sukses pertama. Dipakai oleh `api/index.go` dan `cmd/server`. Test: `TestNewLazyRetriesAfterFailure`.

**Sisa:** `/health` masih liveness-only dan belum mengecek `db.Ping`; monitoring belum bisa membedakan "server hidup" dari "DB siap". Ini tetap backlog.

### H5 — Connection pool PostgreSQL tidak dikonfigurasi

**Status: Selesai (`ffa3667`).**

**Lokasi:** `app/backend/internal/db/db.go`.

Default `database/sql` adalah `MaxOpenConns=0` (tak terbatas). Di Vercel dengan banyak instance, ini bisa menghabiskan batas koneksi Postgres.

**Perbaikan:** `db.Open` mengatur `DB_MAX_OPEN_CONNS` (default 10), `DB_MAX_IDLE_CONNS` (5), `DB_CONN_MAX_LIFETIME_MIN` (15), dan `DB_CONN_MAX_IDLE_TIME_MIN` (5). Variabel dicontohkan di `.env.example`. Test: `TestOpenConfiguresPool`.

### H6 — Kuota ORS mudah habis oleh pemakaian normal

**Status: Diremediasi (P1, CR-003).**

**Lokasi:** `app/frontend/src/pages/HomePage.tsx`, `app/backend/internal/matrix/matrix.go`, `docs/TTD.md`.

Home memanggil satu `/rute` per kategori (saat ini 4) ditambah satu `/rute/matrix` setiap origin berubah. Origin di-snap ke 3 desimal (~100 m), jadi berjalan 1 km menghasilkan sekitar 10 bucket. Dengan kuota ORS Standard 2.000 Directions/hari dan 500 Matrix/hari, puluhan visitor yang berjalan bisa menghabiskan kuota; fallback OSRM public demo tidak punya SLA.

**Perbaikan:** API-008 diperluas dengan matrix POI→POI (N×N) dan TTL cache 24 jam. Home menghitung total/kumulatif dari satu response matrix dan tidak lagi memanggil `/rute`; Directions hanya dipakai saat rute dibuka. Tanpa freeze origin, jadi akurasi metadata tetap seperti sebelumnya. Test: Home tidak memanggil `/rute`, total/kumulatif kartu = matrix, route bar Map memakai matrix untuk `routeOrigin`, fallback haversine/test matrix. Sisa operasional: monitor header rate limit ORS dan tambah limit edge/IP saat deploy.

### H7 — Fallback garis lurus ikut di-cache 24 jam

**Status: Diremediasi (P1).**

**Lokasi:** `app/backend/internal/route/route.go`, pembanding `app/backend/internal/matrix/matrix.go`.

`route.Build` menyimpan hasil apa pun ke cache 24 jam, termasuk `source: "straight"` setelah ORS dan OSRM gagal. Matrix justru tidak menyimpan fallback. Satu kegagalan ganda sementara membuat kombinasi origin/POI memakai garis lurus selama sehari.

**Perbaikan:** `storeRoute` hanya menulis cache bila `source == "ors"`; hasil OSRM dan garis lurus dicoba ulang pada request berikutnya. Test `TestStoreRouteCachesOnlyORS`.

### H8 — Cache rute/matrix dan bucket rate limit tidak dibatasi

**Status: Diremediasi (P1).**

**Lokasi:** `app/backend/internal/route/route.go`, `app/backend/internal/matrix/matrix.go`, `app/backend/internal/middleware/middleware.go`.

- `route.cache` dan `matrix.cache` adalah map global tanpa batas ukuran/eviction; entri kedaluwarsa hanya tertimpa jika kunci yang sama diminta lagi.
- `buckets` rate limiter hanya di-sweep saat `len >= 1024`, dan sweep O(n) untuk setiap kunci baru di atas ambang.
- Kunci bucket memakai `X-Visitor-Id` buatan klien; penyerang bisa merotasi ID dan tidak pernah kena limit 60/menit.

**Perbaikan:** kedua cache dibatasi 1024 entri; saat penuh, entri kedaluwarsa disapu lalu satu entri arbitrer dibuang. Rate limiter memakai bucket IP (600/menit) + visitor (60/menit) bila id valid, atau IP saja (60/menit) tanpa id; map bucket dibatasi 4096 entri dengan sweep pada 1024. Test `TestRouteCacheStaysBounded`, `TestMatrixCacheStaysBounded`, `TestRateLimitCapsVisitorRotationPerIP`, `TestRateLimitBoundsBucketMap`. Sisa: rate limit edge/WAF saat deploy untuk serangan multi-IP.

## 4. Temuan Medium

| ID | Lokasi | Temuan | Status / saran |
|---|---|---|---|
| M1 | `MapPage.tsx` | `routeOrigin` hanya diisi jika masih kosong; perubahan `queryKey` tanpa remount memakai origin lama. Ada `setState` saat render. | **Selesai (P1)**: snapshot per `category:<queryKey>`/`single:<id>` lewat `useEffect`; test navigasi tanpa remount. |
| M2 | `repositories.go` | `SetLike` = SELECT + INSERT/DELETE + COUNT terpisah; `Liked` mengembalikan nilai permintaan, bukan keadaan DB. | **Selesai (P1)**: satu transaksi; `Liked` dari `EXISTS` setelah mutasi. Diverifikasi dengan Postgres 16 lokal dan job CI ber-service Postgres. |
| M3 | `vite.config.ts` | `manifest.icons: []`; roadmap/PRD mengklaim PWA installable. | **Selesai (P1)**: ikon 192/512/maskable dari aset repo; screenshot/Lighthouse menyusul saat konten final. |
| M4 | `PoiDetailPage.tsx` | Hero detail tidak merender gambar; tab Galeri hanya `noGallery`; `galeri_urls` tidak dipakai di detail. | **Selesai (P1)**: grid galeri dari `galeri_urls`; empty state hanya jika kosong. |
| M5 | `useGeolocation.tsx` | `watchPosition` global mulai saat app load, tanpa consent eksplisit. | **Selesai**: first-time visitor memberi consent lewat tombol **Mulai jelajah**; prompt GPS muncul di onboarding dan navigasi menunggu respons (allow/deny/no-answer 15 s). Returning visitor tetap auto-start. |
| M6 | `useGeofence.ts` | Dwell 2 detik hanya dievaluasi saat update posisi; tidak ada timer. | **Selesai (P1)**: timer dwell dijadwalkan saat kandidat masuk dan dibatalkan saat keluar. |
| M7 | `ScanPage.tsx` | `start()` gagal meninggalkan instance tanpa `clear()`; semua error tampil sebagai "denied"; callback QR bisa memicu beberapa navigasi. | **Selesai (P1)**: `clear()` saat gagal, `NotAllowedError` dibedakan, guard decode ganda. |
| M8 | `HomePage.tsx` | `visitedCount = Math.min(visited.length, pois.length)` menghitung ID lama. | **Selesai (P1)**: hanya identifier yang ada di dataset dihitung. |
| M9 | `middleware.go` | Tidak ada request log/durasi/status/metrics; recoverer membuang panic tanpa stack. | **Selesai (P1)**: `slog` request log + panic stack. Metrics/APM menyusul bila diperlukan. |
| M10 | `.github/`, test DB | Tidak ada CI; test DB di-skip tanpa Postgres; tidak ada E2E. | **Selesai (P1)**: GitHub Actions dengan service Postgres + migrasi, backend/race, frontend test/lint/build. E2E tetap backlog. |
| M11 | `docs/openapi.yaml` | Rute mendokumentasikan 404; kode lama 500. 429/405 tidak didokumentasikan; path/metode tak dikenal berupa teks biasa. | **Selesai (P1)**: 404/405 JSON + dokumentasi 429/405. |
| M12 | `MapDrawer.tsx` | `role="dialog"` tanpa `aria-modal`, focus trap, initial focus, atau tombol tutup; drag di seluruh sheet. | **Selesai (P1)**: `aria-modal`, fokus awal di dialog, Trap Tab, Escape, scrim; tanpa tombol tutup, swipe dari seluruh sheet kecuali kontrol interaktif. |
| M13 | `cmd/server/main.go` | Hanya `ReadHeaderTimeout`; tidak ada `WriteTimeout`/`IdleTimeout`. | **Selesai (P1)**: `WriteTimeout` 30 s, `IdleTimeout` 60 s. |

## 5. Temuan Low

| ID | Lokasi | Temuan | Saran / Status |
|---|---|---|---|
| L1 | `utils/distance.ts` | `formatDistance` selalu km/2 desimal; jarak <10 m tampil "0.00 km". | **Selesai**: meter di bawah 1 km, km di atasnya. |
| L2 | `HomePage.tsx` | `RecommendedCard` memanggil `useNarasi` per kartu; sampai 5 request tambahan. | **Diterima**: maksimal 5 request, sudah di-cache TanStack; batching butuh perubahan kontrak API. |
| L3 | `SpotPage.tsx` | Mengambil semua POI lalu memfilter kategori di client, padahal backend mendukung `?kategori_id=`. | **Selesai**: `usePOI(kategoriId)` memakai filter server. |
| L4 | `PoiDetailPage.tsx` | Audio fixed `width: 372`; label tab, "Loading…", "POI not found." hardcoded. | **Selesai**: `w-full max-w-[372px]`, semua label via i18n. |
| L5 | `vite.config.ts` | Precache tidak mencakup audio dan `boundaries.geojson`. | **Diterima**: service worker hanya precache app shell; audio/boundary butuh jaringan (offline penuh = Fase 2). |
| L6 | `PoiDetailPage.tsx` | `navigate(-1)` dari QR deep link dapat keluar aplikasi. | **Selesai**: fallback `/home` bila `location.key === 'default'`. |
| L7 | `visits.ts`, `visitor.ts`, `useTheme.ts`, `i18n/index.tsx` | `localStorage.setItem` tanpa try/catch. | **Selesai**: helper `utils/storage.ts` untuk baca/tulis best-effort. |
| L8 | `utils/home.ts` | `progressPhases(2)` menghasilkan `[1,1,0]`; fase ketiga tanpa dot. | **Selesai**: fase kosong tidak dirender. |
| L9 | `utils/distance.ts` vs `route.go` | `Math.round` JS dan `fmt "%.3f"` Go berbeda di batas setengah; hanya cache miss ekstra. | **Selesai**: `cacheKey` route dan matrix menyamakan pembulatan browser. |

## 6. Drift Dokumen vs Kode

| Dokumen | Klaim | Kondisi setelah remediasi |
|---|---|---|
| `docs/PRD.md` FR-QR-002 (Must Have) | First visit: onboarding lalu otomatis ke detail POI yang discan | **Sesuai** (`887a8f0`) |
| `docs/PRD.md` + `docs/roadmap.md` | Galeri detail selesai | **Sesuai**: tab Galeri merender `galeri_urls` |
| `docs/PRD.md` + `docs/roadmap.md` | PWA installable / manifest selesai | **Sesuai**: ikon 192/512/maskable; Lighthouse belum dijalankan |
| `docs/PRD.md` + `docs/roadmap.md` | Onboarding mencakup izin GPS | **Sesuai**: prompt GPS dipicu tombol **Mulai jelajah**, navigasi menunggu respons |
| `docs/openapi.yaml` | Rute mengembalikan 404 bila POI tidak ditemukan | **Sesuai** (`54f036b`); 429/405 kini punya response component dan 404/405 JSON |
| `docs/konten-swap.md` | Swap galeri tanpa perubahan kode | **Sesuai**: detail merender `galeri_urls` (seed masih kosong) |
| `docs/TTD.md` | Cache rute 24 jam; fallback rute/matrix tidak di-cache | **Sesuai**: hanya `source == "ors"` yang di-cache (H7); cache berbatas 1024 entri |
| `docs/TTD.md` TEST-001 | Functional testing seluruh 8 path/9 operasi dan fitur frontend | **Sebagian**: CI unit/race + frontend test/lint/build; E2E tetap backlog |

## 7. Yang Sudah Baik & Risiko yang Diterima

**Sudah baik:**

- Arsitektur mengikuti rilis 0.1.0: read-only API + like, tanpa CMS/auth/analytics.
- SQL parameterized; `ORS_API_KEY` tidak pernah ke frontend; security headers + CORS + rate limit + panic recovery.
- Fallback ORS → OSRM → garis lurus; matrix haversine; origin snap 100 m; cache query TanStack.
- 4 bahasa lengkap dan paritas key terverifikasi; 12 POI, 48 narasi, 48 audio, boundary dan coordinate konsisten.
- PWA service worker ada (VitePWA), lazy route, loading/error state.
- Dokumentasi sebagian besar sinkron; accepted risks ditulis eksplisit.

**Risiko yang diterima (bukan defect baru):**

- `X-Visitor-Id` bisa dipalsukan/dirotasi; like dan kuota ORS bisa dimanipulasi — sudah dicatat di `docs/TTD.md`.
- Kuota ORS free tier terbatas.
- Tidak ada CMS, auth, analytics, object storage, atau QR generator — keputusan scope rilis 0.1.0.
- E2E/Playwright di luar scope saat ini.
- Konfigurasi deploy (`vercel.json`, `wrangler`, `deploy/`) belum ada.

## 8. Status Remediasi P0

| Temuan | Commit | Perubahan | Bukti |
|---|---|---|---|
| H1 | `887a8f0` | Onboarding gate, target QR, consent GPS | 3 file test frontend baru/diperbarui |
| H2 | `54f036b` | Trim ID, `ErrNotFound`, 404 | `TestParseRouteIDs`, `TestGetRuteMissingPOI404`, `TestPositionsMissingIdentifier` |
| H3 | `043c898` | Migration `0004_required_columns.sql` | `TestRequiredColumnsNotNull` |
| H4 | `fac7522` | `server.NewLazy` | `TestNewLazyRetriesAfterFailure` |
| H5 | `ffa3667` | Batas connection pool via env | `TestOpenConfiguresPool` |

Verifikasi setelah remediasi:

- `go test -race ./...` hijau (dengan DB lokal).
- `npm test` 202 test / 29 file hijau.
- `npm run lint` bersih.
- `npm run build` sukses; PWA generate 24 entri precache.

## 9. Tindak Lanjut Review Pasca-P0

Review fresh-context setelah merge P0 menemukan dua masalah High pada hasil awal; keduanya sudah diperbaiki.

| ID | Temuan | Perbaikan | Status |
|---|---|---|---|
| R1 | `NewLazy` menahan mutex saat `open()` + `Ping()`, sehingga saat DB down semua request (termasuk `/health`) mengantre dan retry terjadi per request. | Open tidak lagi di bawah lock; request lain langsung mendapat fallback; `PingContext` dibatasi 5 detik; test request kedua + `/health` saat open. | Selesai (`e523c9a`) |
| R2 | Melewati tombol lokasi membuat `requested=false` permanen; Map berhenti di "mencari lokasi" dan tombol locate tidak bekerja. | `Mulai jelajah` memanggil `request()`; provider mengekspos `requested`; tombol locate meminta izin bila belum diminta; test Map diperbarui. | Selesai (`77adcd3`) |
| R3 | `localStorage` diblokir membuat gate onboarding memantul terus. | Fallback in-memory + test. | Selesai (`77adcd3`) |
| R4 | `docs/db-schema.sql` melewatkan `0003`; spec sinkronisasi masih menyebut `0001`–`0003`. | Referensi migrasi dilengkapi. | Selesai (`8811e51`) |

**Sisa:** `/health` masih liveness-only; belum mengecek `db.Ping`. Ini tetap backlog.

## 10. Backlog yang Disarankan

**P1 — hardening peluncuran (selesai):**

1. H6 — selesai (matrix N×N, TTL 24 jam, Home tanpa `/rute`); sisa monitor kuota ORS dan limit edge/IP saat deploy.
2. H7 — selesai: cache rute hanya `source == "ors"`.
3. H8 — selesai: cache rute/matrix berbatas 1024, bucket rate limit berbatas 4096, limit IP + visitor; sisa edge rate limit saat deploy.
4. M1–M13 — selesai; sisa Lighthouse PWA, screenshot manifest, dan E2E.

**P2 — Low:** L1, L3, L4, L6–L9 selesai; L2 dan L5 diterima dengan alasan di atas. Sisa `/health` DB-ping, Lighthouse/screenshot PWA, dan E2E tetap backlog.

## 11. Batasan Audit

- Ini review statis + uji runtime terarah, bukan load test, uji perangkat GPS/kamera nyata, atau audit CVE dependency.
- Perilaku `NULL` sebelum perbaikan disimpulkan dari skema dan kode; tidak ada penyisipan baris NULL saat audit read-only.
- Test DB di-skip bila Postgres lokal tidak tersedia; CI menjalankannya dengan service Postgres. Hasil `go test` hijau tanpa DB tidak membuktikan seluruh query repository.
- Temuan Low sudah diremediasi (kecuali L2 dan L5 yang diterima); E2E dan uji perangkat asli tetap di luar cakupan audit ini.

## 12. Delta Setelah Audit (6 Desember 2026)

Pekerjaan berikut terjadi setelah snapshot `166edab`/merge `0833277`, di branch
`feat/detail-situs-ui` dan sudah di-merge ke `development` pada 6 Desember 2026 (branch
fitur dihapus). Bagian ini bukan temuan audit baru; dicatat agar dokumen tetap sinkron
dengan kode.

| Area | Perubahan |
|---|---|
| Detail Situs | UI disamakan dengan FigCraft: carousel loop + autoplay + clone yang menunggu scroll berhenti, header metadata 4 item, tab Lainnya berbentuk tabel, pill bahasa `<details>`, audio card mengikuti parent, gradien hero |
| Audio | `AudioButton` bersama untuk Detail & drawer Peta; state tidak tersedia/gagal (tombol bergaris silang, kartu tetap); narasi gagal menampilkan pesan + retry |
| Kunjungan | `markVisited` dihapus dari `PoiDetailPage`; hanya `useGeofence` yang menandai kunjungan (PRD FR-VISIT-001 diperbaiki) |
| i18n | Kamus `poi.<identifier>` & `kategori.<slug>`, `about.appTitle` diterjemahkan, `Loading…`/alt foto/narasi kosong ditutup, 8 key mati dihapus, test paritas key/placeholder |
| Loading | `MapSkeleton`/`ScanSkeleton`/`DetailSkeleton`, Suspense per-route, prefetch chunk peta saat Home idle |
| Error | `api/errors.ts` + `components/ErrorCard.tsx` dipakai Home/Spot/Detail/Map; Detail membedakan 404 dari kegagalan jaringan |
| Dev | Panel `DevStatePanel` + state `empty`/`slow`, dokumentasi `docs/dev-states.md` |
| Home | Rail horizontal bisa di-drag mouse (`useDragScroll`), peringatan lokasi tanpa tombol ulang dan ikon accent |

Verifikasi pada akhir delta: `go test ./...` hijau; `npm test` 36 file / 265 test, `npm run
lint`, `npm run build` hijau. Tidak ada perubahan backend, skema, atau kontrak API pada
delta ini.
