# Desain: Routing & Finalisasi Stack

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
- Kuota gratis cukup untuk MVP tanpa biaya bulanan.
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
- Response: `{data: {geometry, distance_m, duration_s, fallback}, meta: {...}}`
  dengan kontrak envelope yang sama seperti endpoint lain.
- Urutan POI (nearest neighbor) tetap dihitung client-side; backend hanya
  menghubungkan titik yang sudah diurutkan.
- Validasi: identifier harus ada, jumlah POI 2–10, tidak ada duplikat.
- Cache in-memory `map[key]leg` dengan TTL 24 jam.
  `ponytail: cache hilang saat cold start; pindah ke Redis hanya bila hit rate
  dan latency menuntut.`

### 5.3 Fallback

Jika ORS menjawab 403/429/5xx atau timeout (10 detik):
- kembalikan garis lurus dua titik dengan haversine dan kecepatan 4,5 km/jam;
- sertakan `fallback: true` sehingga frontend menampilkan catatan "rute perkiraan".

Risiko diketahui: profil `foot-walking` sempat down total 18–21 Oktober 2026.
Tidak ada SLA; fallback wajib ada, bukan opsional.

### 5.4 Stack lain

| Layer | Keputusan | Alasan |
|---|---|---|
| Backend | Go `net/http` + `ServeMux` standar (tanpa Gin) | 4+1 endpoint, middleware sederhana; satu dependensi lebih sedikit |
| Styling | Tailwind v4 dengan CSS custom properties | 13 layar dengan token konsisten; token tetap sumber kebenaran |
| Data fetching | TanStack Query | Cache per bahasa, retry, refetch saat kembali ke layar |

## 6. Konsekuensi

- Kontrak API berubah dari 4 menjadi 5 endpoint; `FR-API-007` ditulis ulang.
- `AGENTS.md` §5, TTD §4, dan `openapi.yaml` harus diperbarui bersamaan.
- Variabel lingkungan baru: `ORS_API_KEY` (backend) — masuk ke `docs/branching.md`.
- Tidak ada perubahan pada skema database.

## 7. Yang belum diputuskan

- Paket Collaborative ORS (membutuhkan email institusi UNSOED). Default: Standard.
- Konvensi penamaan token desain menunggu keputusan terpisah; struktur mengikuti
  variable FigCraft yang sudah ada.
