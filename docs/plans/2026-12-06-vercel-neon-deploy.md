# Vercel + Neon Production Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Siapkan deploy produksi dua project Vercel (frontend + backend Go) dengan Neon production, `/health` yang mengecek DB, workflow deploy bertag, E2E smoke, dan Lighthouse manual.

**Architecture:** Frontend dan backend jadi dua Vercel project terpisah; frontend memakai `VITE_API_BASE_URL` ke domain backend. Backend memakai fungsi Go di `app/backend/api` dengan rewrites `/health` + `/api/v1/*`. Migrasi dijalankan sebagai langkah workflow, bukan startup.

**Tech Stack:** Go `net/http` + pgx, PostgreSQL 18 (Neon), React/Vite PWA, GitHub Actions, Vercel CLI, Playwright, Lighthouse.

**Spec:** `docs/TTD.md` Section 6 (Deployment) dan `docs/specs/2026-12-06-image-lightbox-design.md` tidak berubah untuk fitur.

## Global Constraints

- API tetap 8 path / 9 operasi; `/health` tetap path yang sama, hanya perilakunya yang berubah.
- Tidak ada secret di repo. `ORS_API_KEY` hanya di dashboard Vercel backend.
- Migrasi tidak dijalankan saat startup server.
- Role audit MCP `AI_Agent` hanya `SELECT` (read-only) di schema `public`; role runtime aplikasi terpisah (lihat `docs/deployment.md`) karena like butuh `INSERT`/`DELETE` pada `poi_like`.
- Frontend dan backend dua project Vercel terpisah.

## Review Focus

- `/health` mengembalikan 503 saat DB gagal, bukan 200.
- `NewLazy` tidak pernah membuat health hijau saat DB belum siap.
- Readiness smoke memakai endpoint DB (`/api/v1/kategori`), bukan `/health`.
- Workflow tidak pernah deploy dari branch biasa; hanya tag `v*`.
- E2E tidak meninggalkan server atau state yang menggantung.

---

### Task 1: Neon role and verification

**Files:** none (ops).

- [x] Create role `AI_Agent` on branch `br-autumn-forest-bid48j7v` (production): `access: read_only`, `database_name: neondb`, `schemas: ["public"]`.
  - Dibuat manual via SQL editor Neon (7 Des 2026, 04:03 UTC). MCP tidak bisa
    membuatnya: koneksi di-pin sebagai `AI_Agent`, sedangkan role least-privilege
    butuh SQL sebagai owner.
- [x] Verify with `list_postgres_roles`, `describe_branch`, and read-only SQL:
  - Role produksi: `neondb_owner`, `AI_Agent`, `app_runtime` (04:13 UTC).
  - `pg_default_acl`: `neondb_owner` memberi `r` ke `AI_Agent` dan `app_runtime`
    untuk tabel future.
  - `describe_branch` produksi: hanya schema `public`, **0 tabel** —
    `goose_db_version` belum ada, jadi migrasi 1–5 belum jalan di produksi.
  - Staging `br-lively-fire-bilf3yql`: `version_id` 1–5 applied, 12 `poi`,
    4 `kategori`, 48 `narasi`, 649 `poi_like`.
  - `compare_database_schema` staging vs produksi: seluruh objek ada di staging,
    tidak ada di produksi.
- [x] Record the result in the ledger. Do not run DDL or data changes beyond the role creation.
  - `GRANT INSERT, DELETE ON poi_like` ditunda sampai tabel ada; dijalankan
    `.github/workflows/deploy.yml` setelah `go run ./cmd/migrate up`.
  - Detail di `docs/deployment.md` Section 4. Tidak ada DDL/data change via MCP.

### Task 2: Vercel configuration

**Files:**
- Create: `app/backend/vercel.json`
- Create: `app/frontend/vercel.json`
- Modify: `app/backend/.env.example`
- Test: none (validate JSON).

- [ ] **Step 1: Backend rewrites**

```json
{
  "rewrites": [
    { "source": "/health", "destination": "/api/index" },
    { "source": "/api/v1/(.*)", "destination": "/api/index" }
  ]
}
```

- [ ] **Step 2: Frontend SPA fallback**

```json
{
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```

- [ ] **Step 3: Env example**

Add `TRUST_PROXY=1`, `DATABASE_URL_POOLED_NEON=postgres://...-pooler.../neondb?sslmode=require`, and serverless note `DB_MAX_OPEN_CONNS=3`.

- [ ] **Step 4: Validate and commit**

Run: `node -e "JSON.parse(require('fs').readFileSync('app/backend/vercel.json'))"` and same for frontend.
Commit: `feat: add Vercel project configuration`.

### Task 3: DB-aware /health

**Files:**
- Modify: `app/backend/internal/server/server.go`
- Modify: `app/backend/internal/server/lazy.go`
- Test: `app/backend/internal/server/server_test.go`, `lazy_test.go`
- Modify: `docs/TTD.md`, `docs/openapi.yaml`

- [ ] **Step 1: Write failing tests**

- `New(stubDB)` with ping success → 200 `{"status":"ok"}`.
- `New(stubDB)` with ping error → 503 `{"status":"error"}`.
- `New(nil)` → 503 `{"status":"starting"}`.

Use a `database/sql/driver` stub in the test file (no new dependency).

- [ ] **Step 2: Run tests, expect FAIL**

Run: `cd app/backend && go test ./internal/server -run Health -count=1`

- [ ] **Step 3: Implement**

`health` handler pings `db` with `context.WithTimeout(r.Context(), 2*time.Second)`. `NewLazy` fallback becomes a 503 health handler; keep retry behavior for API calls.

- [ ] **Step 4: Update contract docs**

`docs/TTD.md` API-000: 200 ok / 503 error/starting. `docs/openapi.yaml` health responses 200 and 503.

- [ ] **Step 5: Verify and commit**

Run: `cd app/backend && go test ./...`
Commit: `feat: make /health check the database`.

### Task 4: Deploy workflow

**Files:**
- Create: `.github/workflows/deploy.yml`
- Modify: `docs/branching.md`

- [ ] **Step 1: Workflow on tag `v*`**

Jobs: backend (migrate with `DATABASE_URL`, deploy via `npx vercel --prod --token "$VERCEL_TOKEN"` from `app/backend`), readiness smoke (`curl -fsS "$BACKEND_URL/api/v1/kategori"`), frontend (build with `VITE_API_BASE_URL`, deploy from `app/frontend`). Use `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_BE/FE`.

- [ ] **Step 2: Validate YAML and commit**

Run: `node -e "const yaml=require('yaml');yaml.parse(require('fs').readFileSync('.github/workflows/deploy.yml','utf8'))"` if `yaml` is available, else `npx --yes yaml-lint`.
Commit: `ci: deploy tagged releases to Vercel`.

### Task 5: E2E, Lighthouse, docs

**Files:**
- Modify: `app/frontend/package.json`
- Create: `app/frontend/playwright.config.ts`
- Create: `app/frontend/e2e/smoke.spec.ts`
- Create: `scripts/lighthouse.mjs`
- Modify: `.github/workflows/ci.yml`
- Modify: `AGENTS.md`, `docs/TTD.md`, `docs/roadmap.md`, `docs/branching.md`

- [ ] **Step 1: Install deps**

`npm i -D @playwright/test lighthouse` in `app/frontend`; `npx playwright install chromium`.

- [ ] **Step 2: E2E smoke test**

Spec: Home loads → open first POI → Galeri → tap first thumb → lightbox visible → next → close.
Playwright config: `webServer` runs `npm run dev -- --port 4173`, `baseURL: 'http://localhost:4173'`, Chromium only.

- [ ] **Step 3: Lighthouse script**

`scripts/lighthouse.mjs` runs Lighthouse against a URL from `process.argv[2]`, JSON + HTML output to a temp dir.

- [ ] **Step 4: CI job**

Add Playwright job to `.github/workflows/ci.yml` (`npx playwright install --with-deps chromium`, `npm run e2e`).

- [ ] **Step 5: Docs**

K-STACK-007 → Vercel; DEPLOY-001/002; TEST-005 test count; roadmap status; branching environment table; note `/health` readiness and Neon branch expiry (development expires 2026-12-12).

- [ ] **Step 6: Verify and commit**

Run: `npm test`, `npm run lint`, `npm run build`, `npx playwright test`, `go test ./...`.
Commit: `test: add Playwright smoke and Lighthouse script`.
