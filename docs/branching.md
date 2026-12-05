# Branching & Release

| Field | Detail |
|---|---|
| Berlaku untuk | Repo `banyumas-kota-tua` |
| Sumber kebenaran | Satu repo. Environment dipisah lewat branch + platform, bukan repo terpisah |
| Status terkini (6 Des 2026) | Branch kerja aktif: `feat/detail-situs-ui` (Detail Situs FigCraft, i18n nama situs/kategori, skeleton + kartu error, panel state dev; belum di-merge). `development` = `4181df1`; `main` = baseline `v1.0.0`, belum di-merge. Deploy produksi tertunda |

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
| `main` | permanen | Baseline rilis (`v1.0.0`). Saat ini tertinggal dari `development`; belum di-merge. |
| `development` | permanen | Integrasi & staging (`4181df1`). Tempat fitur digabung sebelum rilis; belum memuat pekerjaan Detail Situs/i18n. |
| `feat/detail-situs-ui` | pendek | **Branch kerja aktif** (6 Des 2026) — Detail Situs sesuai FigCraft, i18n nama situs/kategori, skeleton/error, panel state dev. PR ke `development`. |
| `feat/<ringkas>` | pendek | Satu fitur. PR ke `development`. |
| `fix/<ringkas>` | pendek | Satu perbaikan. PR ke `development`. |
| `chore/<ringkas>` | pendek | Tooling, dependency, docs. PR ke `development`. |
| `audit` | sementara | Akumulasi hasil audit P0/P1/P2; basis `development`, merge ke `development` setelah diterima. |
| `audit-fix-p0`, `audit-fix-p1`, ... | sementara | Perbaikan + laporan per putaran audit. Di-merge ke `audit`, bukan langsung ke `development`. |

Aturan penamaan: huruf kecil, `-` sebagai pemisah, maksimal 4 kata.

## 3. Environment

| Environment | Sumber | Frontend | Backend | Database |
|---|---|---|---|---|
| Production | tag `v*` di `main` | Cloudflare (production) | Vercel (production) | Neon branch `main` |
| Staging | `development` | Cloudflare preview tetap | Vercel preview | Neon branch `staging` |
| Preview | PR apa pun | Cloudflare preview per PR | Vercel preview per PR | Neon branch per PR (opsional) |
| Local | mesin developer | `npm run dev` | `go run ./cmd/server` | Postgres Docker / Neon branch lokal |

Production **hanya** di-deploy dari tag, bukan dari push ke branch. Tag adalah
bukti commit mana yang jalan di production.

> Tabel environment di atas adalah target alur rilis. Saat ini belum ada
> `vercel.json`, `wrangler.*`, atau folder `deploy/` di repo — konfigurasi deploy
> dan kredensial platform masih tertunda. Cek lokal: `go test ./...` dari
> `app/backend`; `npm test`, `npm run lint`, `npm run build` dari `app/frontend`.

## 4. Alur Kerja

1. Buat branch dari `development`:
   `git switch -c feat/katalog-filter`
2. Commit kecil dengan Conventional Commits: `feat(spot): tambah filter kategori`,
   `fix(map): perbaiki drawer saat geofence`.
3. Push, buka PR ke `development`.
4. CI wajib hijau: lint, unit test, build. Belum ada E2E otomatis; pengecekan UI
   untuk PR frontend saat ini dilakukan manual.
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
- `v1.0.0` untuk rilis pertama.
- Tag diberi catatan rilis singkat: fitur, perubahan kontrak API, migration DB.

## 7. Database & Konfigurasi

- Satu database per environment. Production tidak pernah dipakai untuk development.
- Migration dijalankan sebagai langkah deploy (`go run ./cmd/migrate up`), bukan
  saat startup server.
- Profil DB lewat `ACTIVE_DB` (`local` / `neon`); `DATABASE_URL` eksplisit menang
  (dipakai Vercel).
- `ORS_API_KEY` hanya di lingkungan backend (Vercel env var / `.env` lokal),
  tidak pernah dikirim ke frontend.
- `OSRM_BASE_URL` opsional untuk cadangan rute (default `https://router.project-osrm.org`);
  bukan secret.
- Secret hanya di dashboard Vercel/Cloudflare/Neon/HeiGIT.

## 8. Yang Tidak Dilakukan

- Repo terpisah untuk production dan development.
- Push langsung ke `main`.
- Deploy production dari branch selain tag.
- Commit `.env` atau secret.
- Cherry-pick antar branch permanen — perbaikan masuk lewat PR ke `development`.
