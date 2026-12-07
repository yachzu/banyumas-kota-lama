# Desain: Routing & Finalisasi Stack

> **Snapshot historis per 28 November 2026.** Keputusan routing di dokumen ini
> masih berlaku (ORS `foot-walking` via backend, fallback OSRM/garis lurus,
> nearest neighbor client-side). Bagian "Non-goal" dan "...tidak ada endpoint
> tulis" sudah dimodifikasi oleh **CR-001** (disetujui 30 November 2026): kini
> ada `PUT`/`DELETE /api/v1/poi/:identifier/like` + tabel `poi_like`.
> Status terkini: `README.md`, `AGENTS.md`, `docs/TTD.md`, `docs/openapi.yaml`.

| Field | Detail |
|---|---|
| Tanggal | 28 November 2026 |
| Status | Disetujui |
| Referensi | `PRD.md` §5.6/§5.7, `TTD.md` §2/§4, `AGENTS.md` §2/§5 |

## 1. Masalah

`router.project-osrm.org` (OSRM public demo) ternyata hanya menyajikan profil
`driving`. Uji langsung: `foot`, `walking`, dan `driving` mengembalikan jarak dan
durasi identik (7.360,9 m / 674 s ≈ 39 km/jam). Jadi requirement rute walking
(FR-ROUTE-003) tidak terpenuhi — yang tampil adalah rute mobil dengan durasi mobil.

Implementasi sebelumnya memanggil OSRM langsung dari browser tanpa API key dan
mengandalkan fallback garis lurus. Polyline tetap tampil, tetapi geometri dan
waktunya salah secara sistematis.

## 2. Tujuan

- Rute benar-benar mengikuti jalur pejalan kaki.
- API key tidak terekspos di browser.
- Kuota gratis cukup untuk rilis 0.1.0 tanpa biaya bulanan.
- Perilaku UI tidak berubah bagi wisatawan (polyline, jarak, durasi, catatan fallback).

## 3. Non-goal

- Tidak menyimpan rute di database.
- Tidak membuat endpoint tulis; endpoint rute bersifat read-only (GET).
- Tidak mengubah cara nearest neighbor dihitung (tetap client-side).
- Tidak membangun server routing sendiri pada fase ini.

## 4. Alternatif yang dipertimbangkan

| Alternatif | Kelebihan | Kekurangan | Keputusan |
|---|---|---|---|
| Self-host OSRM + profil foot | Tanpa kuota, tanpa key | Butuh VPS + ~1–2 GB RAM + ops | ditunda |
| **OpenRouteService via backend** | Profil `foot-walking` benar, gratis, key aman | Perlu endpoint baru; bergantung pihak ketiga | **dipilih** |
| OpenRouteService langsung dari browser | Tanpa endpoint baru | API key terekspos, kuota bisa disalahgunakan | ditolak |
| Garis lurus + estimasi 4,5 km/jam | Nol biaya & dependensi | Gagal FR-ROUTE-003/006 | hanya sebagai fallback |

## 5. Keputusan

### 5.1 Routing

- Provider: OpenRouteService (HeiGIT), host baru `api.heigit.org`.
- Endpoint: `https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson`
  (tanpa `/` setelah `openrouteservice`). Host lama `api.openrouteservice.org`
  sudah dihapus 24 November 2026.
- Kuota Standard (gratis): 2.000 directions/hari, 40/menit; geocoding 3.000/hari.
  Cukup untuk ratusan kunjungan per hari. Paket Collaborative (gratis, untuk
  institusi akademik) menyediakan 10.000/hari — opsional, tidak mengubah kode.
- API key disimpan sebagai `ORS_API_KEY` di lingkungan backend, never di frontend.

### 5.2 Endpoint baru

```
GET /api/v1/rute?poi=<identifier1>,<identifier2>,...
```

- Backend mencari koordinat POI dari database, lalu memanggil ORS sekali per
  permintaan (maksimal 50 waypoint sesuai batas ORS).
- Response: `{data: {geometry, distance_m, duration_s, source, fallback}, meta: {...}}`
  dengan kontrak envelope yang sama seperti endpoint lain. `source` bernilai
  `ors`, `osrm`, atau `straight`; `fallback` bernilai `true` bila `source != ors`.
- Urutan POI (nearest neighbor) tetap dihitung client-side; backend hanya
  menghubungkan titik yang sudah diurutkan.
- Validasi: identifier harus ada, jumlah POI 2–10, tidak ada duplikat.
- Cache in-memory `map[key]leg` dengan TTL 24 jam.
  `ponytail: cache hilang saat cold start; pindah ke Redis hanya bila hit rate
  dan latency menuntut.`

### 5.3 Fallback berjenjang

| Tingkat | Sumber | Timeout | Hasil | `source` |
|---|---|---|---|---|
| 1 | ORS `foot-walking` | 8 s | Rute jalan kaki sesuai jalan nyata | `ors` |
| 2 | OSRM public demo `/route/v1/foot/...` | 5 s | Geometry mengikuti jalan, tapi profil aslinya driving | `osrm` |
| 3 | Haversine lokal | — | Garis lurus dua titik | `straight` |

Aturan untuk tingkat 2:

- OSRM demo hanya menyajikan profil `driving` (nama `foot` di-alias). Ambil
  **geometry dan distance**-nya, tetapi **hitung ulang durasi** dengan kecepatan
  jalan kaki 4,5 km/jam (`distance / 1,25`). Jangan pakai durasi dari OSRM.
- Base URL dapat di-set lewat `OSRM_BASE_URL` (default `https://router.project-osrm.org`).
- Total tunggu terburuk sebelum tingkat 3 ≈ 13 detik.

Aturan umum:

- Setiap tingkat hanya dipakai bila tingkat sebelumnya gagal (403/429/5xx/timeout).
- Hasil akhir di-cache 24 jam apa pun sumbernya.
- `fallback: true` untuk `osrm` dan `straight`; UI menampilkan pesan berbeda:
  `ors` = "rute jalan kaki", `osrm` = "rute perkiraan (mengikuti jalan)",
  `straight` = "rute perkiraan (garis lurus)".

Alasan memakai OSRM sebagai cadangan: polyline yang mengikuti jalan tetap lebih
berguna daripada garis lurus, walaupun jalannya adalah jalur mobil.

Risiko diketahui: ORS `foot-walking` sempat down total 18–21 Oktober 2026, dan
OSRM public demo juga tanpa SLA. Keduanya adalah layanan gratis pihak ketiga;
fallback lokal wajib ada, bukan opsional.

### 5.4 Stack lain

| Layer | Keputusan | Alasan |
|---|---|---|
| Backend | Go `net/http` + `ServeMux` standar (tanpa Gin) | 7 path / 8 operasi saat ini (term. like CR-001), middleware sederhana; satu dependensi lebih sedikit |
| Styling | Tailwind v4 dengan CSS custom properties | 13 layar dengan token konsisten; token tetap sumber kebenaran |
| Data fetching | TanStack Query | Cache per bahasa, retry, refetch saat kembali ke layar |

## 6. Konsekuensi

- Kontrak API saat itu berubah dari 4 menjadi 5 endpoint; `FR-API-007` ditulis ulang. Status terkini: 6 path API + `/health` (8 operasi) — lihat `docs/openapi.yaml`.
- `AGENTS.md` §5, TTD §4, dan `openapi.yaml` harus diperbarui bersamaan.
- Variabel lingkungan baru: `ORS_API_KEY` (backend) dan `OSRM_BASE_URL` (opsional,
  default public demo) — masuk ke `docs/branching.md`.
- Tidak ada perubahan pada skema database.

## 7. Yang belum diputuskan

- Paket Collaborative ORS (membutuhkan email institusi UNSOED). Default: Standard.
- Konvensi penamaan token desain menunggu keputusan terpisah; struktur mengikuti
  variable FigCraft yang sudah ada.
