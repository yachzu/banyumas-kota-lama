# H6 C2 Matrix N×N Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menghapus 4 panggilan `/rute` dari Beranda dan menjadikan satu response matrix sebagai sumber angka kartu kategori dan route bar.

**Architecture:** API-008 mengembalikan `pois` (origin→POI) plus `matrix` (POI→POI). Home dan route bar menghitung total/kumulatif dari matrix; `/rute` hanya menyediakan geometry. Cache matrix 24 jam, origin tetap snap 100 m, tanpa freeze.

**Tech Stack:** Go `net/http`, ORS Matrix, React + TypeScript, TanStack Query, Vitest.

**Spec:** `docs/specs/2026-12-04-matrix-nxn-design.md`

## Global Constraints

- Tetap 8 path / 9 operasi API; tidak ada endpoint baru.
- Response tetap envelope `{data, meta}`.
- Tidak ada tabel, auth, atau dependency baru.
- `pois[i]` = origin→POI; `matrix[i][j]` = POI i→POI j.
- Matrix TTL 24 jam; origin snap 3 desimal; tanpa freeze.
- `≈` hanya saat `source != "ors"`.
- Path/operasi lain tidak berubah.

## Review Focus

- Sel matrix `null` di ORS → seluruh matrix fallback haversine, bukan sebagian.
- Dimensi/identifier matrix tidak cocok → frontend fallback, tidak crash.
- Rute 1 POI dan 0 POI.
- Tanpa GPS / matrix masih pending.
- Route bar memakai matrix untuk origin snapshot, bukan GPS yang bergerak.
- 15 POI + origin = 16×16, masih di bawah batas ORS 2.500 pasangan.

---

## Task 1: Spec CR-003 + kontrak OpenAPI

**Files:**
- Create: `docs/specs/2026-12-04-matrix-nxn-design.md`
- Modify: `docs/openapi.yaml` (`WalkMatrix`, deskripsi API-008)
- Create: `docs/plans/2026-12-04-matrix-nxn.md`

**Interfaces:**
- Produces: kontrak `matrix.identifiers`, `matrix.distance_m`, `matrix.duration_s`.

- [x] **Step 1: Tulis spec CR-003**

Isi: masalah 4 directions, keputusan matrix N×N, contoh response, fallback, TTL 24 jam, tanpa freeze, dampak kuota, non-goals.

- [x] **Step 2: Update `WalkMatrix` di OpenAPI**

Tambahkan object `matrix` dengan `identifiers: string[]`, `distance_m: number[][]`, `duration_s: number[][]`. Update deskripsi TTL menjadi 24 jam.

- [x] **Step 3: Commit**

```bash
git add docs/specs/2026-12-04-matrix-nxn-design.md docs/plans/2026-12-04-matrix-nxn.md docs/openapi.yaml
git commit -m "docs: add CR-003 matrix N×N contract"
```

---

## Task 2: Backend matrix pairwise

**Files:**
- Modify: `app/backend/internal/matrix/matrix.go`
- Modify: `app/backend/internal/matrix/matrix_test.go`

**Interfaces:**
- Produces:
```go
type Matrix struct {
    Identifiers []string    `json:"identifiers"`
    DistancesM  [][]float64 `json:"distance_m"`
    DurationsS  [][]float64 `json:"duration_s"`
}

type Result struct {
    POIs   []Entry `json:"pois"`
    Matrix Matrix  `json:"matrix"`
    Source string  `json:"source"`
}
```

- [x] **Step 1: Tulis test gagal `TestFromORSParsesPairwiseMatrix`**

Server ORS mengembalikan matrix 3×3 untuk origin + 2 POI. Assert `POIs` berisi baris origin, dan `Matrix.DistancesM[0][1]`, `Matrix.DurationsS[1][0]` sesuai response.

- [x] **Step 2: Jalankan test, pastikan gagal**

```bash
cd app/backend && go test ./internal/matrix -run TestFromORSParsesPairwiseMatrix -v
```

Expected: FAIL karena `Result.Matrix` belum ada.

- [x] **Step 3: Implementasi di `matrix.go`**

Kirim `locations = [origin, ...pois]`, `sources`/`destinations` semua indeks. Parse matrix penuh, validasi dimensi `(n+1)×(n+1)`, lalu potong:
- `POIs[i]` dari `distances[0][i+1]`
- `Matrix.DistancesM[i][j]` dari `distances[i+1][j+1]`
- idem duration.

- [x] **Step 4: Jalankan test, pastikan lulus**

```bash
cd app/backend && go test ./internal/matrix -run TestFromORSParsesPairwiseMatrix -v
```

- [x] **Step 5: Update test null dan fallback**

`TestFromORSRejectsNullCell` memakai matrix 2×2 dengan null di `[1][1]`. `TestFallbackUsesStraightLineAndWalkingSpeed` memakai 2 POI dan memeriksa matrix pairwise haversine.

- [x] **Step 6: Ubah TTL**

```go
const cacheTTL = 24 * time.Hour
```

- [x] **Step 7: Jalankan seluruh test package**

```bash
cd app/backend && go test ./internal/matrix
```

- [x] **Step 8: Commit**

```bash
git add app/backend/internal/matrix
git commit -m "feat(matrix): return pairwise POI matrix"
```

---

## Task 3: Frontend types + helper itinerary

**Files:**
- Modify: `app/frontend/src/api/types.ts`
- Create: `app/frontend/src/utils/routeMatrix.ts`
- Create: `app/frontend/src/utils/routeMatrix.test.ts`
- Modify: `app/frontend/src/utils/home.ts`
- Modify: `app/frontend/src/utils/home.test.ts`

**Interfaces:**
```ts
export interface WalkMatrix {
  pois: WalkMetric[]
  matrix?: {
    identifiers: string[]
    distance_m: number[][]
    duration_s: number[][]
  }
  source: string
}

export type Itinerary = {
  identifiers: string[]
  distanceM: number
  durationS: number
  stopDistancesM: number[]
}

export function itineraryFromMatrix(
  stops: POI[],
  data: Pick<WalkMatrix, 'pois' | 'matrix'>,
): Itinerary | undefined
```

- [x] **Step 1: Tulis test `itineraryFromMatrix`**

Kasus: 3 POI berurutan, urutan dibalik, identifier tidak ada, 1 POI, array kosong.

- [x] **Step 2: Implementasi helper**

Leg pertama dari `data.pois`; leg berikutnya dari `data.matrix`; hasilkan total dan `stopDistancesM`. Kembalikan `undefined` bila data tidak lengkap.

- [x] **Step 3: Tambah `stopDistancesM` ke `routeEstimate`**

Kembalikan kumulatif yang sama dengan total, termasuk leg origin→POI pertama.

- [x] **Step 4: Jalankan test util**

```bash
cd app/frontend && npm test -- src/utils/routeMatrix.test.ts src/utils/home.test.ts
```

- [x] **Step 5: Commit**

```bash
git add app/frontend/src/api/types.ts app/frontend/src/utils/routeMatrix.ts app/frontend/src/utils/routeMatrix.test.ts app/frontend/src/utils/home.ts app/frontend/src/utils/home.test.ts
git commit -m "feat(frontend): derive itinerary from walk matrix"
```

---

## Task 4: Home memakai matrix, bukan `/rute`

**Files:**
- Modify: `app/frontend/src/pages/HomePage.tsx`
- Modify: `app/frontend/src/pages/HomePage.test.tsx`

- [x] **Step 1: Tulis test baru**

Mock matrix 2 POI: origin→A 1000 m, A→B 500 m. Assert header `1.50 km`, baris `1.00 km` dan `1.50 km`, tanpa `≈`. Assert `api.rute` tidak dipanggil.

- [x] **Step 2: Hapus route queries**

Hapus `useQueries`, `ruteQuery`, `api`, `categoriesInView`, `categorySection`, dan IntersectionObserver kategori.

- [x] **Step 3: Ganti header/baris**

Header dari `itineraryFromMatrix`; baris dari `itinerary.stopDistancesM[index]`. Fallback ke `estimate.stopDistancesM[index]` dengan `≈`.

- [x] **Step 4: Jalankan test Home**

```bash
cd app/frontend && npm test -- src/pages/HomePage.test.tsx
```

- [x] **Step 5: Commit**

```bash
git add app/frontend/src/pages/HomePage.tsx app/frontend/src/pages/HomePage.test.tsx
git commit -m "feat(home): use walk matrix for category route metrics"
```

---

## Task 5: Map route bar memakai matrix

**Files:**
- Modify: `app/frontend/src/pages/MapPage.tsx`
- Modify: `app/frontend/src/pages/MapPage.test.tsx`

- [x] **Step 1: Tulis test baru**

Matrix untuk 2 POI: origin→A 10 m, A→B 740 m. Directions `distance_m` 400 m. Assert route bar menampilkan `0.75 km` (matrix menang), bukan `0.40 km`.

- [x] **Step 2: Tambah query matrix untuk `routeOrigin`**

```ts
const routeWalkQuery = useWalkMatrix(routeOrigin)
const routeItinerary = itineraryFromMatrix(routeStops, routeWalkQuery.data?.data)
```

- [x] **Step 3: Pakai matrix di RouteBar**

`distanceM`, `durationS`, `estimate`, dan `stopDistances` memakai `routeItinerary` bila ada; jika tidak, fallback ke `routeData` seperti sekarang.

- [x] **Step 4: Jalankan test Map**

```bash
cd app/frontend && npm test -- src/pages/MapPage.test.tsx
```

- [x] **Step 5: Commit**

```bash
git add app/frontend/src/pages/MapPage.tsx app/frontend/src/pages/MapPage.test.tsx
git commit -m "feat(map): use walk matrix for route bar metrics"
```

---

## Task 6: Sinkronisasi dokumen + verifikasi penuh

**Files:**
- Modify: `docs/TTD.md`
- Modify: `AGENTS.md`
- Modify: `docs/specs/2026-12-04-audit-end-to-end.md`
- Modify: `docs/specs/2026-12-03-api-efficiency-design.md`
- Modify: `docs/specs/2026-12-03-walk-matrix-design.md`

- [x] **Step 1: Update dokumen**

TTD API-008, AGENTS Section 5/K-DEC-010, status C2, status H6 di laporan audit, dan catatan revisi di spec matrix lama.

- [x] **Step 2: Jalankan verifikasi**

```bash
cd app/backend && go test ./...
cd app/backend && go test -race ./...
cd app/frontend && npm test
cd app/frontend && npm run lint
cd app/frontend && npm run build
```

- [x] **Step 3: Commit**

```bash
git add docs AGENTS.md
git commit -m "docs: record matrix N×N rollout"
```

---

## Setelah H6

Belum merge ke `audit` sampai P1 selesai. Urutan berikutnya:

1. Plan H7 + H8: cache route hanya `ors`, cache berbatas, sweep rate limiter.
2. Plan Medium backend/API/CI: M2, M9, M10, M11, M13.
3. Plan Medium frontend: M1, M3, M4, M6, M7, M8, M12.
4. Verifikasi penuh, update laporan audit, merge `audit-fix-p1` → `audit` dengan `--no-ff`.
