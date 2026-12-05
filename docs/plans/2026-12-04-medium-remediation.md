# Medium Audit Remediation Plan (M1–M13, M5 selesai)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menutup seluruh temuan Medium audit P1 di `audit-fix-p1`.

**Architecture:** Backend menambah transaksi like, JSON 404/405, logging, timeout server, dan CI. Frontend memperbaiki snapshot origin peta, ikon PWA, galeri detail, dwell timer geofence, pemulihan scanner, hitungan kunjungan, dan aksesibilitas drawer.

**Tech Stack:** Go `net/http`/`database/sql`/`log/slog`, React + TypeScript, Vitest, GitHub Actions.

**Spec:** `docs/specs/2026-12-04-audit-end-to-end.md` Section 4.

## Global Constraints

- Tidak ada endpoint, tabel, auth, atau dependency baru.
- Kontrak API-008/CR-003 tidak berubah.
- Seed tetap tanpa `galeri_urls`; galeri hanya dirender bila array berisi.
- Icon PWA dibuat dari aset repo, bukan layanan eksternal.
- Semua perubahan perilaku punya test yang gagal sebelum implementasi.

## Review Focus

- Like ganda/unlike mengembalikan keadaan DB yang sebenarnya.
- 404/405 selalu JSON `{"message":...}`, bukan teks `net/http`.
- Panic tetap 500 JSON dan tercatat dengan stack.
- Drawer: fokus awal, Escape/Tab trap, drag hanya dari handle.
- Scanner: start gagal tidak menyisakan instance; QR ganda tidak navigasi dua kali.
- Geofence: dwell 2 detik berjalan tanpa update posisi baru.
- PWA: manifest memuat 192/512/maskable.

---

## Task A1: M2 like atomik

**Files:**
- Modify: `app/backend/internal/repositories/repositories.go`
- Modify: `app/backend/internal/repositories/like_db_test.go`

**Interfaces:**
- Produces: `SetLike` tetap signature sama; `Liked` diambil dari `EXISTS` setelah mutasi dalam transaksi.

- [x] **Step 1: Tambah test DB**

Di `TestLikeDBSiklus`, setelah unlike query `SELECT EXISTS(...)` langsung dan bandingkan dengan `unliked.Liked`. Tambah kasus like idempoten: dua like berurutan, `Liked` tetap true, count tidak naik.

- [x] **Step 2: Jalankan test (skip jika DB tak ada)**

```bash
cd app/backend && go test ./internal/repositories -run TestLikeDBSiklus -v
```

- [x] **Step 3: Implementasi transaksi**

`BeginTx(ctx, nil)`; `SELECT id` di dalam tx; INSERT/DELETE; lalu satu query `SELECT count(*), EXISTS(SELECT 1 FROM poi_like WHERE poi_id=$1 AND visitor_id=$2)`; commit. Semua error → rollback.

- [x] **Step 4: Test package + commit**

```bash
cd app/backend && go test ./internal/repositories
git add app/backend/internal/repositories
git commit -m "fix(like): return authoritative state in one transaction"
```

---

## Task A2: M13 timeout server

**Files:**
- Modify: `app/backend/cmd/server/main.go`

- [x] **Step 1: Implementasi**

Tambah `WriteTimeout: 30 * time.Second`, `IdleTimeout: 60 * time.Second` pada `http.Server`.

- [x] **Step 2: Build + commit**

```bash
cd app/backend && go build ./...
git add app/backend/cmd/server
git commit -m "fix(server): add write and idle timeouts"
```

---

## Task A3: M11 JSON 404/405 + OpenAPI

**Files:**
- Modify: `app/backend/internal/server/server.go`
- Modify: `app/backend/internal/server/server_test.go`
- Modify: `docs/openapi.yaml`

**Interfaces:**
- Produces: `jsonError(code int) http.HandlerFunc`.

- [x] **Step 1: Tulis test gagal**

`TestErrorsAreJSON`: `GET /tidak-ada` → 404, `Content-Type` JSON, body `{"message":"Not Found"}`. `POST /api/v1/poi` → 405 JSON.

- [x] **Step 2: Implementasi**

`jsonError` menulis header JSON + `{"message": http.StatusText(code)}`. Daftarkan `mux.HandleFunc("/", jsonError(404))` dan satu pola tanpa metode untuk tiap path API (7 pola) dengan `jsonError(405)`. Pola metode-spesifik tetap menang.

- [x] **Step 3: Test server + commit**

```bash
cd app/backend && go test ./internal/server
git add app/backend/internal/server
git commit -m "fix(server): return JSON for unknown paths and methods"
```

- [x] **Step 4: OpenAPI**

Tambahkan komponen `TooManyRequests` dan `MethodNotAllowed` (schema `Error`), lalu `"429"` + `"405"` pada 8 path (referencing components). Tambahkan `"404"` yang belum ada di endpoint kategori/health bila perlu.

- [x] **Step 5: Commit**

```bash
git add docs/openapi.yaml
git commit -m "docs(api): document 405 and 429"
```

---

## Task A4: M9 logging

**Files:**
- Modify: `app/backend/internal/middleware/middleware.go`
- Modify: `app/backend/internal/middleware/middleware_test.go`

**Interfaces:**
- Produces: `logging(next http.Handler) http.Handler`, `statusRecorder`.

- [x] **Step 1: Tulis test gagal**

`TestRecovererLogsPanicWithStack`: set `slog.SetDefault(slog.New(slog.NewTextHandler(&buf, nil)))`, handler yang panic, request → 500 JSON dan buffer memuat `panic` + `stack`.

`TestLoggingRecordsStatus`: handler 418; buffer memuat `status=418` dan `path=/x`.

- [x] **Step 2: Implementasi**

`Wrap = logging(recoverer(security(cors(rateLimit(next)))))`. `logging` mencatat method, path, status, duration_ms, ip. `recoverer` menulis `slog.Error("panic", "error", recovered, "stack", string(debug.Stack()))` sebelum response 500.

- [x] **Step 3: Test + commit**

```bash
cd app/backend && go test ./internal/middleware
git add app/backend/internal/middleware
git commit -m "fix(middleware): log requests and panic stacks"
```

---

## Task A5: M10 CI

**Files:**
- Create: `.github/workflows/ci.yml`

- [x] **Step 1: Tulis workflow**

Job `backend`: `ubuntu-latest`, service `postgres:16` (POSTGRES_PASSWORD=postgres, db banyumas, port 5432, healthcheck pg_isready), setup Go dari `app/backend/go.mod`, `go run ./cmd/migrate up` dengan `DATABASE_URL=postgres://postgres:postgres@localhost:5432/banyumas?sslmode=disable`, lalu `go test -count=1 ./...` + `go test -race ./...` di `app/backend`.

Job `frontend`: setup Node 22, `npm ci`, `npm test`, `npm run lint`, `npm run build` di `app/frontend`.

- [x] **Step 2: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add backend and frontend workflow"
```

---

## Task B1: M1 route origin snapshot

**Files:**
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Modify: `app/frontend/src/pages/MapPage.test.tsx`

- [x] **Step 1: Tulis test gagal**

Back/forward: render `/map?poi=a,b&origin=X`, lalu `rerender` dengan entry `/map?poi=c,d&origin=Y` (atau history push) dan assert `useRute`/`useWalkMatrix` terakhir memakai origin Y, bukan X.

- [x] **Step 2: Implementasi**

Ganti `routeOriginFor` + setState saat render dengan `useEffect` yang dipicu `snapshotId`:
`category:<queryKey>` atau `single:<routePoi>`; saat id berubah, `setRouteOrigin(categoryRoute ? (urlOrigin ?? originCoords) : originCoords)`.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/pages/MapPage.test.tsx
git add app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "fix(map): reset route origin when route changes"
```

---

## Task B2: M8 visited count

**Files:**
- Modify: `app/frontend/src/pages/HomePage.tsx`
- Modify: `app/frontend/src/pages/HomePage.test.tsx`

- [x] **Step 1: Tulis test gagal**

Dataset 2 POI, localStorage berisi 3 identifier (2 valid + 1 lama) → tampil `2 / 2 dikunjungi`, bukan `2 / 2` dari `Math.min(3,2)`; progress 100%.

- [x] **Step 2: Implementasi**

`const known = new Set(pois.map(p => p.identifier)); const visitedCount = visited.filter(id => known.has(id)).length`.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/pages/HomePage.test.tsx
git add app/frontend/src/pages/HomePage.tsx app/frontend/src/pages/HomePage.test.tsx
git commit -m "fix(home): count only visited POIs in dataset"
```

---

## Task B3: M6 geofence dwell timer

**Files:**
- Modify: `app/frontend/src/hooks/useGeofence.ts`
- Modify: `app/frontend/src/hooks/useGeofence.test.tsx`

- [x] **Step 1: Tulis test gagal**

Tanpa rerender/update posisi, `advanceTimersByTime(2000)` → toast muncul dan chime dipanggil.

- [x] **Step 2: Implementasi**

Saat kandidat baru masuk, jadwalkan `dwellTimer` selama `DWELL_MS`; timer memanggil helper `announce` bila `candidate.current` masih identifier yang sama dan `resolveVisit` masih match. Batalkan timer saat kandidat berubah/`null`/accuracy >12/unmount.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/hooks/useGeofence.test.tsx
git add app/frontend/src/hooks/useGeofence.ts app/frontend/src/hooks/useGeofence.test.tsx
git commit -m "fix(geofence): fire dwell from a timer"
```

---

## Task B4: M7 scanner

**Files:**
- Modify: `app/frontend/src/pages/ScanPage.tsx`
- Create: `app/frontend/src/pages/ScanPage.test.tsx`

- [x] **Step 1: Tulis test gagal**

Mock `html5-qrcode`: `start` reject `NotAllowedError` → tampil `scan.denied` dan `clear` dipanggil. `start` reject error lain → tampil `common.error`, bukan denied. Decode callback dua kali → `navigate` hanya sekali.

- [x] **Step 2: Implementasi**

`start`: buat instance lokal, `try { await start } catch (error) { await instance.clear().catch(() => {}); setDenied(error.name === 'NotAllowedError'); if not denied setError(t('common.error')) }`. Callback QR memakai `scanned.current` guard; `open` set guard sebelum stop/navigate.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/pages/ScanPage.test.tsx
git add app/frontend/src/pages/ScanPage.tsx app/frontend/src/pages/ScanPage.test.tsx
git commit -m "fix(scan): clean up failed starts and guard navigation"
```

---

## Task B5: M4 galeri detail

**Files:**
- Modify: `app/frontend/src/pages/PoiDetailPage.tsx`
- Create: `app/frontend/src/pages/PoiDetailPage.test.tsx`

- [x] **Step 1: Tulis test gagal**

POI dengan `galeri_urls: ['/a.jpg','/b.jpg']`, klik tab Galeri → dua `<img>` dengan alt berisi nama POI. POI tanpa galeri → `detail.noGallery`.

- [x] **Step 2: Implementasi**

Tab Galeri merender grid `grid-cols-2 gap-2` dari `poi.galeri_urls`; `loading="lazy"`, `alt={`${poi.nama} ${index+1}`}`. `noGallery` hanya bila array kosong. Hero tetap seperti sekarang.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/pages/PoiDetailPage.test.tsx
git add app/frontend/src/pages/PoiDetailPage.tsx app/frontend/src/pages/PoiDetailPage.test.tsx
git commit -m "feat(detail): render gallery from galeri_urls"
```

---

## Task B6: M12 drawer a11y

**Files:**
- Modify: `app/frontend/src/components/map/MapDrawer.tsx`
- Modify: `app/frontend/src/pages/MapPage.test.tsx`

- [x] **Step 1: Tulis test gagal**

Buka drawer: `aria-modal="true"`, tombol tutup ada dan menerima fokus awal, Escape memanggil `onClose`; Tab dari elemen terakhir kembali ke pertama.

- [x] **Step 2: Implementasi**

Tambah `X` close button di kanan atas (aria-label `map.closeDrawer` — tambah key 4 bahasa bila belum ada). `aria-modal="true"`. `useEffect` fokus close button saat mount. `onKeyDown` pada dialog: Escape → onClose; Tab → trap dalam daftar focusable. Pindahkan `onPointerDown/Move/Up/Cancel` dari outer div ke handle.

- [x] **Step 3: Test + commit**

```bash
cd app/frontend && npm test -- src/pages/MapPage.test.tsx
git add app/frontend/src/components/map/MapDrawer.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "fix(drawer): add modal focus handling and close button"
```

---

## Task B7: M3 ikon PWA

**Files:**
- Create: `app/frontend/public/icons/icon.svg`
- Create: `app/frontend/public/icons/icon-192.png`
- Create: `app/frontend/public/icons/icon-512.png`
- Create: `app/frontend/public/icons/maskable-512.png`
- Modify: `app/frontend/vite.config.ts`

- [x] **Step 1: Buat ikon**

SVG 512×512: field `#1F6F54`, ring `#CDB26A`, monogram/gate putih; versi maskable beri padding 20% di dalam field. Render dengan Chromium headless ke PNG 192/512 (`--screenshot`, `--window-size`, `--default-background-color=00000000`).

- [x] **Step 2: Daftarkan manifest**

`icons: [{192 any}, {512 any}, {maskable-512 purpose:"maskable"}]`, `apple-touch-icon` 192 di `index.html` bila belum ada.

- [x] **Step 3: Verifikasi build + commit**

```bash
cd app/frontend && npm run build && ls dist/icons
git add app/frontend/public/icons app/frontend/vite.config.ts app/frontend/index.html
git commit -m "feat(pwa): add installable icon set"
```

---

## Task C: Dokumen + verifikasi

**Files:**
- Modify: `docs/specs/2026-12-04-audit-end-to-end.md`
- Modify: `docs/TTD.md` (bila perilaku berubah: error JSON, timeout, CI)
- Modify: `AGENTS.md` bila klaim berubah

- [x] **Step 1: Update status Medium M1–M13**

Tandai selesai dengan ringkasan perbaikan + test. Catat sisa: Lighthouse, rate limit edge, screenshot PWA.

- [x] **Step 2: Verifikasi penuh**

```bash
cd app/backend && go test ./... && go test -race ./...
cd app/frontend && npm test && npm run lint && npm run build
```

- [x] **Step 3: Commit**

```bash
git add docs AGENTS.md
git commit -m "docs: record medium remediation"
```
