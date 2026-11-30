# AI Agent Knowledge Base — MVP
## Digital Toponymy Heritage Trail — Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 1.0 (MVP) |
| Tanggal | 16 Agustus 2026 |
| Tujuan | Konteks wajib dibaca AI agent sebelum membantu development |
| Status | MVP — implementasi belum dimulai |

---

## 1. Ringkasan Proyek

| ID | Knowledge |
|---|---|
| K-BIZ-001 | Public Web App (PWA) menampilkan info toponimi/sejarah Kota Lama Banyumas ke wisatawan, diakses via scan QR fisik |
| K-BIZ-002 | Klien: Tim Peneliti Hibah Riset Toponimi, Universitas Jenderal Soedirman (UNSOED) |
| K-BIZ-003 | Tahap **MVP** — banyak fitur "ideal" sengaja tidak dikerjakan (lihat Section 3) |
| K-BIZ-004 | Seluruh kode ditulis di repo ini mengikuti keputusan stack di Section 2 |
| K-BIZ-005 | Tidak ada admin/CMS. Konten diintegrasikan developer langsung ke database |

## 2. Tech Stack Final (Wajib Diikuti)

| ID | Layer | Keputusan |
|---|---|---|
| K-STACK-001 | Frontend | React + Vite + TypeScript, PWA |
| K-STACK-002 | Peta | Leaflet + OpenStreetMap (bukan Mapbox/Google Maps) |
| K-STACK-003 | Backend | Go `net/http` standar (`ServeMux`), REST API read-only — langsung jadi handler Vercel tanpa adaptor |
| K-STACK-004 | Database | PostgreSQL (managed atau self-hosted, provider fleksibel) |
| K-STACK-005 | Reverse Proxy | Nginx — hanya untuk jalur VPS (opsi migrasi) |
| K-STACK-006 | Static Assets | Dideploy bersama frontend — BUKAN object storage terpisah |
| K-STACK-007 | Hosting Frontend | Cloudflare (wrangler/static assets), free tier |
| K-STACK-008 | Hosting Backend | Vercel (fungsi Go serverless) — **hybrid**: jalur VPS + Nginx + Docker tersedia untuk migrasi/scale-up |
| K-STACK-009 | Autentikasi | Tidak ada di MVP |
| K-STACK-010 | i18n | i18n custom ringan (JSON + helper `t()`) — id, en, cn, jp |
| K-STACK-011 | Routing | OpenRouteService (`foot-walking`) via backend; cadangan OSRM public demo (durasi dihitung ulang 4,5 km/jam), terakhir garis lurus. Nearest neighbor tetap client-side |
| K-STACK-012 | Styling | Tailwind v4 dengan CSS custom properties sebagai token desain |
| K-STACK-013 | Data fetching | TanStack Query (cache per bahasa, retry, refetch) |

## 3. Keputusan Scope MVP

| ID | Keputusan |
|---|---|
| K-DEC-001 | TIDAK ADA CMS Admin/Dashboard di MVP |
| K-DEC-002 | TIDAK ADA Object Storage terpisah |
| K-DEC-003 | TIDAK ADA QR Code Generator dalam sistem |
| K-DEC-004 | TIDAK ADA Dashboard Analytics |
| K-DEC-005 | TIDAK ADA sistem akun/login |
| K-DEC-006 | 4 bahasa: id, en, cn, jp (kode negara untuk China/Jepang, sesuai pill di desain) |
| K-DEC-007 | Backend read-only — dikecualikan oleh **CR-001** (disetujui 2026-11-30): `PUT`/`DELETE /api/v1/poi/:identifier/like` + field `like_count`/`liked_by_me`. Endpoint lain tetap GET saja |
| K-DEC-008 | Docker opsional, bukan wajib |
| K-DEC-009 | Fitur Rute Wisata (polyline + jarak realtime) adalah bagian scope MVP — urutan POI (nearest neighbor) dihitung client-side, geometry rute walking diambil backend dari OpenRouteService |

> **Ekspansi masa depan (belum dibangun):** CMS, auth, dan admin dashboard adalah
> kemungkinan pengembangan setelah MVP — TIDAK ditolak permanen. Butuh Change
> Request & pendanaan tersendiri (lihat Section 7).

## 4. Skema Data Ringkas

```
kategori(id, nama)
poi(id, identifier[unique slug], nama, kategori_id, latitude, longitude, galeri_urls[], metadata, created_at, updated_at)
narasi(id, poi_id, bahasa[id/en/cn/jp], teks_narasi, audio_url)
```

Tidak ada tabel: `admin_user`, `activity_log`, `analytics_event`, `poi_galeri`, `rute`
(rute wisata dihitung dinamis dari data POI — tidak disimpan sebagai tabel terpisah).

## 5. Kontrak API

| Endpoint | Method | Auth |
|---|---|---|
| `/api/v1/poi` | GET | Tidak perlu |
| `/api/v1/poi/:identifier` | GET | Tidak perlu |
| `/api/v1/poi/:identifier/narasi?lang=` | GET | Tidak perlu |
| `/api/v1/kategori` | GET | Tidak perlu |
| `/api/v1/rute?poi=...` | GET | Tidak perlu |

Tidak ada endpoint lain. Tidak ada header Authorization di MVP ini. Endpoint rute
hanya menerima identifier POI; geometry diambil backend dari OpenRouteService
dengan `ORS_API_KEY`. Urutan POI tetap dihitung client-side.

## 6. Pembagian Tanggung Jawab

| Developer | UNSOED |
|---|---|
| Seluruh pekerjaan teknis (analisis, UI/UX, frontend, backend, database, integrasi konten/bahasa/audio/QR-link, deployment, testing, dokumentasi) | Menyediakan seluruh konten (data POI, koordinat, narasi 4 bahasa, gambar, audio), validasi konten, cetak & pasang QR fisik, domain institusi (jika ada) |

## 7. Kapan Agent Harus Bertanya, Bukan Berasumsi

| ID | Situasi |
|---|---|
| K-ASK-001 | Permintaan fitur di luar Section 3 (CMS, auth, admin, storage, QR generator, analytics) — konfirmasi dulu: apakah ini saatnya ekspansi, atau Change Request yang ditunda? |
| K-ASK-002 | Data konten dari UNSOED belum lengkap tapi diminta implementasi fitur terkait |
| K-ASK-003 | Instruksi yang bertentangan dengan Section 2/3 dokumen ini |

## 8. Dokumen Terkait

| Dokumen | Kapan Dirujuk |
|---|---|
| `docs/specs/` | Design & spec keputusan project ini |
| `docs/PRD.md` | Requirement fungsional detail |
| `docs/TTD.md` | Arsitektur, skema data, kontrak API |
| `docs/db-schema.sql` | DDL siap jalan untuk setup database |
| `docs/openapi.yaml` | Spesifikasi API formal (Postman/Swagger) |
| `docs/roadmap.md` | Status fase & deliverable project |
| `docs/branching.md` | Branch, environment, versi, dan alur rilis |
| `docs/plans/` | Rencana implementasi per fase (task atomic) |
