# Branching & Release

| Field | Detail |
|---|---|
| Berlaku untuk | Repo `banyumas-kota-tua` |
| Sumber kebenaran | Satu repo. Environment dipisah lewat branch + platform, bukan repo terpisah |
| Status terkini (10 Des 2026) | Branch kerja aktif: `development` (integrasi). `main` memuat rilis `v0.1.0` dan `v0.1.1`; per 10 Des 2026 `main` 3 commit di atas `development`, jadi `development` di-fast-forward ke `main` sebelum PR integrasi berikutnya. Kandidat `v0.1.2` (teks Tentang/atribusi FIB) di `fix/about-app-text` |

## 1. Prinsip

- **Satu repo** untuk frontend, backend, dan docs. Tidak ada repo "production"
  dan repo "development" terpisah — itu menyebabkan drift, PR lintas repo, dan
  deployment yang bukan hasil build.
- **`main` selalu production-ready.** Setiap commit di `main` sudah lolos CI dan
  bisa di-deploy kapan saja.
- **Environment ditentukan oleh branch + konfigurasi platform**, bukan oleh repo.
- Tidak ada secret di repo. Hanya `.env.example`; nilai asli di env var platform.

## 2. Branch

| Branch | Umur | Fungsi |
|---|---|---|
| `main` | permanen | Rilis produksi saat ini (`v0.1.1`); production-ready, hanya lewat PR + tag `v*`. |
| `development` | permanen | **Branch kerja aktif** — integrasi & staging. Memuat rilis 0.1.0 + Detail Situs/i18n/dark theme (merge 6–7 Des 2026). Per 10 Des 2026 tertinggal 3 commit dari `main`; fast-forward ke `main` sebelum PR berikutnya. |
| `feat/<ringkas>` | pendek | Satu fitur. PR ke `development`; hapus setelah merge. |
| `fix/<ringkas>` | pendek | Satu perbaikan. PR ke `development`. |
| `chore/<ringkas>` | pendek | Tooling, dependency, docs. PR ke `development`. |
| `audit` | sementara | Akumulasi hasil audit P0/P1/P2; basis `development`, merge ke `development` setelah diterima. |
| `audit-fix-p0`, `audit-fix-p1`, ... | sementara | Perbaikan + laporan per putaran audit. Di-merge ke `audit`, bukan langsung ke `development`. |

Aturan penamaan: huruf kecil, `-` sebagai pemisah, maksimal 4 kata.

## 3. Environment

| Environment | Sumber | Frontend | Backend | Database |
|---|---|---|---|---|
| Production | tag `v*` di `main` | Vercel (production) | Vercel (production) | Neon branch `production` |
| Staging | `development` | Vercel preview | Vercel preview | Neon branch `development` |
| Preview | PR apa pun | Vercel preview per PR | Vercel preview per PR | Neon branch per PR (opsional) |
| Local | mesin developer | `npm run dev` | `go run ./cmd/server` | Postgres Docker / Neon branch lokal |

Production **hanya** di-deploy dari tag, bukan dari push ke branch. Tag adalah
bukti commit mana yang jalan di production.

> Deployment dijalankan `.github/workflows/deploy.yml` pada tag `v*`: verifikasi
> tag ada di `main`, migrasi `goose` ke Neon production, deploy backend,
> readiness + CORS smoke, lalu deploy frontend. Secret yang dibutuhkan:
> `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID_BE`,
> `VERCEL_PROJECT_ID_FE`, `DATABASE_URL_NEON_PROD`, `BACKEND_URL`,
> `FRONTEND_URL`, dan `VITE_API_BASE_URL`. Env backend di dashboard Vercel dan
> langkah lengkapnya ada di `docs/deployment.md`. Cek lokal: `go test ./...`
> dari `app/backend`; `npm test`, `npm run lint`, `npm run build`,
> `npm run e2e` dari `app/frontend`.

## 4. Alur Kerja

1. Buat branch dari `development`:
   `git switch -c feat/katalog-filter`
2. Commit kecil dengan Conventional Commits: `feat(spot): tambah filter kategori`,
   `fix(map): perbaiki drawer saat geofence`.
3. Push, buka PR ke `development`.
4. CI wajib hijau: lint, unit test, build, dan Playwright smoke (job `e2e`).
   Pengecekan UI manual tetap disarankan untuk perubahan visual.
5. Review minimal 1 orang, lalu squash-merge.
6. Rilis: PR `development` → `main`, tag `vX.Y.Z`, deploy dari tag.
7. Hapus branch fitur setelah merge.

### Alur audit

1. `audit` dibuat dari `development`; `audit-fix-pN` dibuat dari branch fix yang relevan.
2. Laporan audit disimpan di `docs/specs/`.
3. `audit-fix-pN` di-merge ke `audit` dengan `--no-ff` agar riwayat tetap terlihat.
4. Setelah semua putaran audit diterima, `audit` di-merge ke `development`; arsip `audit-fix-pN` dipertahankan sampai tidak diperlukan, lalu dihapus.

## 5. Proteksi `main`

- Push langsung ditolak; hanya lewat PR.
- Wajib CI hijau dan minimal 1 approval.
- Force-push dan penghapusan branch ditolak.
- Riwayat linear (squash merge) agar `git log` mudah dibaca.

## 6. Versi & Tag

- Format `vMAJOR.MINOR.PATCH` (SemVer).
- `v0.1.0` untuk rilis publik pertama.
- Tag diberi catatan rilis singkat: fitur, perubahan kontrak API, migration DB.

## 7. Database & Konfigurasi

- Satu database per environment. Production tidak pernah dipakai untuk development.
- Branch Neon `development` (staging) **expired 2026-12-12**; perpanjang atau buat
  ulang sebelum tanggal itu. Production memakai branch `production`.
- Runtime produksi memakai role aplikasi (bukan `AI_Agent`) dengan `SELECT` pada
  semua tabel + `INSERT`/`DELETE` pada `poi_like`; detail grant di `docs/deployment.md`.
- Migration dijalankan sebagai langkah deploy (`go run ./cmd/migrate up`), bukan
  saat startup server.
- Profil DB lewat `ACTIVE_DB` (`local` / `neon`); `DATABASE_URL` eksplisit menang
  (dipakai Vercel).
- `ORS_API_KEY` hanya di lingkungan backend (Vercel env var / `.env` lokal),
  tidak pernah dikirim ke frontend.
- `OSRM_BASE_URL` opsional untuk cadangan rute (default `https://router.project-osrm.org`);
  bukan secret.
- Secret hanya di dashboard Vercel/Neon/HeiGIT dan GitHub Actions secrets.

## 8. Yang Tidak Dilakukan

- Repo terpisah untuk production dan development.
- Push langsung ke `main`.
- Deploy production dari branch selain tag.
- Commit `.env` atau secret.
- Cherry-pick antar branch permanen — perbaikan masuk lewat PR ke `development`.
