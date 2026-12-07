# Desain — Sinkronisasi Dokumen dengan Progres Implementasi

Tanggal: 2026-11-30

## Intent

README, AGENTS, PRD, TTD, roadmap, OpenAPI, db-schema, branching, konten-swap, spec lama, dan plan lama saat ini bertentangan dengan kode yang sudah berjalan. Tujuannya satu sumber kebenaran: siapa pun yang membaca repo melihat status, struktur, API, skema, dan perintah yang sama dengan kode.

## Approaches

- **A. Dokumen mengikuti kode (dipilih).** Semua dokumen disesuaikan dengan implementasi; tidak ada folder kosong atau config baru dibuat.
- **B. Kode mengikuti dokumen lama.** Ditolak: membuat `deploy/`, `e2e/`, `components/ui/`, `public/assets/poi/` hanya menambah scaffolding kosong.
- **C. Tambah `STATUS.md` tanpa menyentuh dokumen lama.** Ditolak: kontradiksi lama tetap hidup.

## Goals

- Status konsisten: **Rilis 0.1.0 terimplementasi di branch `development`**, menunggu deployment produksi dan data final UNSOED.
- API konsisten: 7 path / 8 operasi (`GET /health` + 5 GET + `PUT`/`DELETE like`) dan 4 tabel (`kategori`, `poi`, `narasi`, `poi_like`).
- Contoh konsisten memakai `kota-lama-banyumas` dan path audio nyata; `galeri_urls` kosong di seed.
- Route konsisten: `/home`, `/map`, `/scan`, `/spot`, `/about`, `/poi/:identifier`, `/onboarding`.
- Perintah konsisten: `go test ./...` dari `app/backend`; `npm test`, `npm run lint`, `npm run build` dari `app/frontend`.
- Dokumen historis (`docs/specs/*`, `docs/plans/*`) diberi label snapshot dan penunjuk ke status terkini, bukan dihapus.

## Non-goals / Anti-goals

- Tidak mengubah runtime, API, schema, atau test.
- Tidak membuat folder/config kosong agar README lama "benar".
- Tidak menimpa keputusan CR-001: like tetap menjadi pengecualian read-only yang sah.
- Tidak menghapus catatan risiko like anonim di TTD.

## Constraints

- `AGENTS.md` tetap konteks wajib agent; Section 1, 4, 5, 8 harus sinkron dengan README/TTD.
- `docs/openapi.yaml` tetap spesifikasi formal; `info.description` tidak boleh lagi menyebut read-only/5 endpoint.
- `docs/db-schema.sql` adalah DDL pendamping; migration `0001`–`0004` tetap sumber kebenaran skema.
- `content/` adalah sumber narasi/koordinat; duplikasi koordinat di `content/coordinates.json` dan `content/*/coordinate.md` tidak dihapus, cukup diberi catatan peran.
- Go mod menyatakan `go 1.26.10`; docs tidak boleh lagi menulis Go 1.22+.
- Tidak ada E2E/Playwright dan tidak ada `vercel.json`/`wrangler.*`; docs tidak boleh mengklaim keduanya sudah ada.

## Keputusan

1. README ditulis ulang sebagai ringkasan kondisi aktual + struktur folder yang benar + quickstart per subdir.
2. `AGENTS.md`: status implementasi, skema 4 tabel, API 7 endpoint, CR-001 ringkas, referensi `docs/konten-swap.md`.
3. `PRD.md`/`TTD.md`: status bukan lagi Draft; FR-API-005 dibaca dengan pengecualian CR-001; tambah FR baru untuk like; contoh dan hitungan endpoint/test diperbarui.
4. `roadmap.md`: deliverable ditandai sesuai kode; yang benar-benar tertunda hanya deployment produksi dan data final UNSOED.
5. `openapi.yaml`, `db-schema.sql`, `branching.md`, `konten-swap.md`: koreksi deskripsi, contoh, DDL `poi_like`, dan perintah.
6. Spec/plan lama: ditambah banner "snapshot historis per <tanggal>; status terkini ada di README/AGENTS/TTD"; checklist plan ditandai sesuai implementasi.
7. `content/tts.config.json`: catatan scope audio disesuaikan dengan file yang ada.
8. Tidak ada perubahan kode aplikasi; hanya dokumentasi dan catatan config konten.

## Yang tersisa untuk implementer

- Patch tiap file sesuai keputusan di atas, commit atomik per kelompok dokumen.
- Verifikasi: grep tidak ada lagi klaim "belum ada kode", "5 endpoint", "3 tabel", "read-only tanpa pengecualian", folder fiktif, atau perintah di root yang tidak ada.
- Jalankan ulang `go test ./...` dan `npm test` untuk memastikan tidak ada perubahan runtime (dokumen saja).
