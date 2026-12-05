# H7 + H8 Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hentikan cache fallback rute, batasi cache rute/matrix, dan batasi bucket rate limiter per IP + visitor.

**Architecture:** Cache hanya menyimpan hasil ORS; setiap map cache punya batas entri dengan sweep kedaluwarsa saat insert. Rate limiter memakai dua bucket (IP 10× limit, visitor 1× limit) dan hard cap map.

**Tech Stack:** Go `net/http`, `sync.Mutex`, map + `time`.

**Spec:** `docs/specs/2026-12-04-audit-end-to-end.md` (H7, H8).

## Global Constraints

- Tidak ada dependency baru, tabel, endpoint, atau perubahan kontrak response.
- TTL rute/matrix tetap 24 jam untuk hasil ORS.
- Fallback (`osrm`, `straight`) tidak boleh masuk cache rute.
- Limit visitor default tetap `RATE_LIMIT_PER_MIN` (60); limit IP = 10×.
- Map cache/bucket wajib berbatas meski semua entri belum kedaluwarsa.

## Review Focus

- Satu kegagalan ORS+OSRM sementara tidak boleh mengunci garis lurus 24 jam.
- Cache penuh dengan entri hidup tetap berhenti tumbuh dan tetap bisa melayani insert.
- Rotasi `X-Visitor-Id` dari satu IP tetap kena limit IP.
- Banyak visitor sah di satu IP (NAT/museum wifi) tidak saling memblokir pada 60 request pertama.
- Request tanpa `X-Visitor-Id` valid tetap memakai bucket IP saja.

---

## Task 1: H7 cache rute hanya ORS

**Files:**
- Modify: `app/backend/internal/route/route.go`
- Modify: `app/backend/internal/route/route_test.go`

**Interfaces:**
- Produces: `storeRoute(key string, route models.Rute) models.Rute`, `resetRouteCache()`, `routeCacheMaxEntries`.

- [x] **Step 1: Tulis test gagal**

`TestStoreRouteCachesOnlyORS`: reset cache; `storeRoute("fallback", models.Rute{Source: "straight", Fallback: true})`; assert `cache["fallback"]` tidak ada. `storeRoute("ors", models.Rute{Source: "ors"})`; assert ada dan `expires` ~24 jam.

- [x] **Step 2: Jalankan test, pastikan gagal**

```bash
cd app/backend && go test ./internal/route -run TestStoreRouteCachesOnlyORS -v
```

Expected: FAIL karena `storeRoute` belum ada.

- [x] **Step 3: Implementasi**

Pindahkan blok `mu.Lock(); cache[key] = ...; mu.Unlock()` dari `Build` ke `storeRoute`; `Build` mengembalikan `storeRoute(key, route), nil`. `storeRoute` tidak menulis apa pun bila `route.Source != "ors"`.

- [x] **Step 4: Jalankan test**

```bash
cd app/backend && go test ./internal/route -run TestStoreRouteCachesOnlyORS -v
```

- [x] **Step 5: Commit**

```bash
git add app/backend/internal/route
git commit -m "fix(route): cache only ORS routes"
```

---

## Task 2: H8 cache rute + matrix berbatas

**Files:**
- Modify: `app/backend/internal/route/route.go`
- Modify: `app/backend/internal/route/route_test.go`
- Modify: `app/backend/internal/matrix/matrix.go`
- Modify: `app/backend/internal/matrix/matrix_test.go`

**Interfaces:**
- Produces: `routeCacheMaxEntries = 1024`, `pruneRouteCacheLocked(now time.Time)`, `matrixCacheMaxEntries = 1024`, `pruneMatrixCacheLocked(now time.Time)`, `resetMatrixCache()`.

- [x] **Step 1: Tulis dua test gagal**

`TestRouteCacheStaysBounded`: reset; isi `cache` dengan `routeCacheMaxEntries` entri hidup (`expires` +1 jam); `storeRoute("new", models.Rute{Source: "ors"})`; assert `len(cache) <= routeCacheMaxEntries` dan entri `"new"` ada.

`TestMatrixCacheStaysBounded`: reset; isi `cache` dengan `matrixCacheMaxEntries` entri hidup; panggil `pruneMatrixCacheLocked(time.Now())` lalu simpan satu entri baru lewat helper yang sama dengan `Build`; assert `len(cache) <= matrixCacheMaxEntries`. (Ekstrak penyimpanan matrix menjadi `storeMatrix(key string, result Result)` agar bisa dites tanpa ORS/DB.)

- [x] **Step 2: Jalankan test, pastikan gagal**

```bash
cd app/backend && go test ./internal/route ./internal/matrix -run 'StaysBounded' -v
```

- [x] **Step 3: Implementasi**

Sebelum insert: bila `len(cache) >= max`, hapus semua entri kedaluwarsa; bila masih `>= max`, hapus satu entri arbitrer sampai di bawah max. Terapkan di `storeRoute` dan `storeMatrix`.

- [x] **Step 4: Jalankan test package**

```bash
cd app/backend && go test ./internal/route ./internal/matrix
```

- [x] **Step 5: Commit**

```bash
git add app/backend/internal/route app/backend/internal/matrix
git commit -m "fix(cache): bound route and matrix entries"
```

---

## Task 3: H8 rate limiter IP + visitor dan hard cap

**Files:**
- Modify: `app/backend/internal/middleware/middleware.go`
- Modify: `app/backend/internal/middleware/middleware_test.go`

**Interfaces:**
- Produces: `limitKey{key string; limit int}`, `clientIP(r *http.Request) string`, `rateLimits(r *http.Request) []limitKey`, `bucketMaxEntries = 4096`.

- [x] **Step 1: Tulis dua test gagal**

`TestRateLimitCapsVisitorRotationPerIP`: `RATE_LIMIT_PER_MIN=1`; 10 request dari IP sama dengan 10 visitor berbeda → 200; request ke-11 (visitor baru) → 429.

`TestRateLimitBoundsBucketMap`: isi `buckets` dengan `bucketMaxEntries` entri hidup; request dari IP baru → 200 dan `len(buckets) <= bucketMaxEntries`.

- [x] **Step 2: Jalankan test, pastikan gagal**

```bash
cd app/backend && go test ./internal/middleware -run 'CapsVisitorRotation|BoundsBucketMap' -v
```

Expected: FAIL (rotasi visitor lolos; map tumbuh).

- [x] **Step 3: Implementasi**

`rateLimits` mengembalikan `ip:<host>` dengan limit `limitPerMinute()` bila tidak ada visitor valid. Bila visitor valid, kembalikan dua kunci: `ip:<host>` dengan limit `10*limitPerMinute()` dan `visitor:<id>` dengan limit `limitPerMinute()`. `rateLimit`: lock sekali, untuk setiap kunci ambil/buat bucket (`ensureBucketLocked`), naikkan count, tandai `blocked` bila salah satu melewati limit. `ensureBucketLocked` melakukan sweep pada `bucketSweepThreshold` dan evict satu entri arbitrer pada `bucketMaxEntries`. Pertahankan `Retry-After: 60` dan body JSON yang ada.

- [x] **Step 4: Jalankan seluruh test middleware**

```bash
cd app/backend && go test ./internal/middleware
```

- [x] **Step 5: Commit**

```bash
git add app/backend/internal/middleware
git commit -m "fix(ratelimit): combine IP and visitor buckets"
```

---

## Task 4: Dokumen + verifikasi penuh

**Files:**
- Modify: `docs/TTD.md`
- Modify: `docs/specs/2026-12-04-audit-end-to-end.md`

- [x] **Step 1: Update dokumen**

TTD: API-005 cache hanya `source == "ors"` (OSRM/straight tidak di-cache); catatan routing menyesuaikan; rate limit menjadi 60/menit per visitor, 600/menit per IP, bucket map berbatas 4096. Laporan audit: H7/H8 → Diremediasi (P1) dengan ringkasan perbaikan; checklist berikutnya H6–H8 selesai.

- [x] **Step 2: Verifikasi**

```bash
cd app/backend && go test ./... && go test -race ./...
cd app/frontend && npm test && npm run lint && npm run build
```

- [x] **Step 3: Commit**

```bash
git add docs
git commit -m "docs: record H7/H8 hardening"
```
