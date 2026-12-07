# Product Requirements Document (PRD)
## Digital Toponymy Heritage Trail — Kota Lama Banyumas

| Field | Detail |
|---|---|
| Versi | 0.1.0 |
| Tanggal | 16 Agustus 2026 (disinkronkan 6 Desember 2026) |
| Status | Implemented — rilis 0.1.0 + penyempurnaan Detail Situs/i18n/lightbox/dark theme sudah di `development` (merge 6–7 Des 2026); konfigurasi deploy Vercel/Neon siap, menunggu kredensial, deployment, & konten final UNSOED |

---

## 1. Latar Belakang

Kota Lama Banyumas memiliki nilai sejarah dan toponimi yang perlu disajikan secara interaktif kepada wisatawan di lapangan. Sistem ini menghubungkan lokasi fisik dengan informasi digital (narasi, galeri, audio guide, rute wisata) melalui kode QR, tanpa memerlukan instalasi aplikasi native — cukup browser mobile, mengenali dan menjelajahi Kota Lama Banyumas.

## 2. Tujuan Produk

| ID | Tujuan |
|---|---|
| GOAL-01 | Menyediakan akses digital terhadap informasi toponimi dan sejarah Kota Lama Banyumas |
| GOAL-02 | Membantu wisatawan menemukan dan menjelajahi POI melalui peta interaktif |
| GOAL-03 | Menyediakan informasi dalam beberapa bahasa (Indonesia, Inggris, Mandarin, Jepang) |
| GOAL-04 | Menghadirkan pengalaman audio guide |
| GOAL-05 | Menghubungkan lokasi fisik dengan informasi digital melalui kode QR |
| GOAL-06 | Menyediakan rute wisata dengan polyline dan jarak realtime (single & multi POI) |
| GOAL-07 | Menyediakan fondasi sistem yang dapat dikembangkan pada fase berikutnya (CMS, auth, admin dashboard — di luar scope rilis 0.1.0 ini) |

## 3. Target Pengguna (Persona)

| Persona | Deskripsi |
|---|---|
| P-01 Wisatawan Domestik | Mengakses via scan QR di lokasi, browser mobile |
| P-02 Wisatawan Mancanegara | Membutuhkan narasi dalam Bahasa Inggris/Mandarin/Jepang |
| P-03 Masyarakat Umum / Pelajar / Mahasiswa | Mengakses untuk edukasi, riset sejarah lokal |
| P-04 Komunitas Sejarah & Budaya | Pengguna yang tertarik detail toponimi lebih dalam |

> **Catatan:** Tidak ada persona "Admin CMS" pada rilis 0.1.0 ini — pengelolaan konten dilakukan langsung oleh tim pengembang melalui proses integrasi teknis (lihat Section 6), bukan melalui dashboard.

## 4. Ruang Lingkup

### 4.1 Termasuk dalam Scope 0.1.0
- Public Web Application berbasis PWA (React + Vite + TypeScript)
- Peta interaktif (Leaflet + OpenStreetMap) menampilkan marker POI dan posisi pengguna
- Halaman detail POI: narasi, galeri gambar, audio guide
- Dukungan 4 bahasa: Indonesia, Inggris, Mandarin, Jepang (i18n custom ringan — JSON + helper `t()`)
- Akses melalui kode QR (deep link ke halaman POI) + scanner QR built-in di frontend
- Rute wisata single POI maupun multi POI dengan polyline dan jarak realtime; urutan titik dihitung client-side, geometry walking diambil backend dari OpenRouteService
- Katalog POI (pencarian + filter kategori) dan progress kunjungan (lokal per perangkat)
- Halaman Tentang: info aplikasi, panduan pengguna, cara kerja, kredit
- Pilihan tema terang/gelap (tersimpan per perangkat)
- Backend REST API (Go `net/http` standar) — read-only, **kecuali** like anonim (`PUT`/`DELETE /api/v1/poi/:identifier/like`, CR-001)
- Database PostgreSQL (POI, kategori, narasi multibahasa, `poi_like`)
- Like per POI dengan identitas anonim per perangkat (`X-Visitor-Id`), tanpa akun/login
- Deployment: frontend dan backend ke Vercel (dua project), database Neon production (jalur VPS + Nginx + Docker sebagai opsi migrasi/scale-up)

### 4.2 Eksplisit DI LUAR Scope 0.1.0 (Jangan Diimplementasikan Tanpa Change Request)

| ID | Item Di Luar Scope | Keterangan |
|---|---|---|
| OOS-001 | CMS Admin / Dashboard Admin | Konten diintegrasikan langsung oleh developer, bukan lewat UI admin |
| OOS-002 | Media Upload / Object Storage khusus | Static assets dideploy bersama frontend via static hosting/CDN |
| OOS-003 | Translation Management System | Terjemahan disediakan UNSOED dalam bentuk file, diintegrasikan manual oleh developer |
| OOS-004 | QR Code Generator / QR Code Management | QR dibuat, dicetak, dipasang oleh pihak UNSOED via layanan pihak ketiga |
| OOS-005 | Dashboard Analytics / visitor analytics lanjutan | Tidak ada tracking/analytics pada rilis 0.1.0 ini |
| OOS-006 | Sistem akun pengguna / login wisatawan | Tidak ada autentikasi untuk wisatawan |
| OOS-007 | Payment system | Tidak relevan untuk rilis 0.1.0 |
| OOS-008 | Aplikasi native Android/iOS | Tetap berbasis PWA/web |
| OOS-009 | Offline mode penuh | Tidak ada requirement caching penuh di rilis 0.1.0 ini |

> **Nota bene ekspansi masa depan:** CMS, sistem autentikasi, dan admin dashboard
> bukanlah penolakan permanen — ketiganya adalah kemungkinan pengembangan setelah
> Fitur di luar rilis 0.1.0. Implementasi tersebut memerlukan Change Request dan pendanaan
> tersendiri, terpisah dari scope rilis 0.1.0 ini (lihat juga Section 6, CONTENT-004).

## 5. Functional Requirements (Atomic)

### 5.1 Public Web Application — Umum

| ID | Requirement | Prioritas |
|---|---|---|
| FR-APP-001 | Sistem HARUS dapat diakses melalui browser mobile tanpa instalasi aplikasi | Must Have |
| FR-APP-002 | Sistem HARUS menyediakan onboarding singkat bagi pengguna baru | Should Have |
| FR-APP-003 | Sistem HARUS responsive terhadap ukuran layar mobile (mobile-first) | Must Have |
| FR-APP-004 | Sistem HARUS dapat diinstal sebagai PWA (Add to Home Screen) | Nice to Have |
| FR-APP-005 | Sistem HARUS menyediakan halaman Tentang berisi info aplikasi, panduan pengguna, cara kerja, dan kredit | Should Have |
| FR-APP-006 | Sistem HARUS menyediakan pilihan tema terang/gelap yang tersimpan per perangkat dan mengikuti preferensi sistem saat pertama dibuka | Should Have |
| FR-APP-007 | Sistem HARUS menyediakan preferensi "Buka rute di aplikasi peta" (peta aplikasi default, atau Google Maps) yang tersimpan per perangkat; bila izin lokasi ditolak, tautan Google Maps dipakai sebagai fallback | Should Have |
| FR-APP-008 | Setiap halaman yang mengambil data HARUS menampilkan skeleton saat memuat dan kartu error dengan tombol "Coba lagi" saat gagal (jaringan/server/umum); identifier POI yang tidak ada menampilkan pesan "tidak ditemukan" tanpa tombol ulang | Should Have |

### 5.2 Peta Interaktif

| ID | Requirement | Prioritas |
|---|---|---|
| FR-MAP-001 | Sistem HARUS menampilkan peta menggunakan Leaflet + OpenStreetMap | Must Have |
| FR-MAP-002 | Sistem HARUS menampilkan marker untuk setiap POI aktif | Must Have |
| FR-MAP-003 | Sistem HARUS menampilkan posisi pengguna di peta (jika izin lokasi diberikan) | Must Have |
| FR-MAP-004 | Pengguna HARUS dapat melakukan zoom/pan pada peta | Must Have |
| FR-MAP-005 | Setiap marker HARUS dapat di-tap untuk membuka detail POI | Must Have |
| FR-MAP-006 | Sistem HARUS menampilkan polyline rute wisata di peta sesuai rute aktif | Must Have |
| FR-MAP-007 | Sistem HARUS menampilkan jarak total dan sisa jarak rute wisata | Must Have |
| FR-MAP-008 | Sistem HARUS menandai kunjungan dan menampilkan notifikasi "Anda tiba di …" saat pengguna berada di dalam polygon geofence POI (`content/boundaries/site-boundaries.geojson`). Tidak ada zona notifikasi terpisah; akurasi GPS harus ≤12 m dan posisi stabil ~2 detik | Should Have |
| FR-MAP-009 | Sistem HARUS menampilkan bar progres rute: total jarak/waktu tetap di meta bar, pill `n/total`, badge urutan pada pin, daftar situs berurutan dengan **sisa jarak ke tiap situs** mengikuti rute dari posisi pengguna, serta status "Selesai" saat semua situs terkunjungi | Should Have |

### 5.3 Detail POI, Galeri, dan Audio Guide

| ID | Requirement | Prioritas |
|---|---|---|
| FR-POI-001 | Sistem HARUS menampilkan narasi toponimi untuk setiap POI sesuai bahasa terpilih | Must Have |
| FR-POI-002 | Sistem HARUS menampilkan galeri gambar untuk setiap POI (jika tersedia) | Should Have |
| FR-POI-003 | Sistem HARUS menyediakan audio guide yang dapat diputar/dijeda per POI, sesuai bahasa terpilih; tombol dinonaktifkan dengan penanda garis silang bila audio belum tersedia atau gagal dimuat, tanpa menghilangkan kartu audio | Must Have |
| FR-POI-004 | Sistem HARUS menampilkan kategori POI (mis. bangunan bersejarah, tempat ibadah) sebagai metadata | Should Have |
| FR-POI-005 | Tab "Lainnya" HARUS menampilkan nama situs, kategori, koordinat (6 desimal), jarak/waktu tempuh, jumlah suka, dan metadata tambahan dari `poi.metadata` (whitelist); key internal tidak ditampilkan | Should Have |
| FR-POI-006 | Gambar POI HARUS memakai aset WebP yang sudah diskalakan per slot (thumbnail grid, cover kartu 1:1, carousel untuk kartu lebar & hero, ukuran besar untuk zoom); setiap gambar menampilkan skeleton saat dimuat dan placeholder gambar rusak bila gagal dimuat atau tidak tersedia | Should Have |

### 5.4 Multibahasa

| ID | Requirement | Prioritas |
|---|---|---|
| FR-LANG-001 | Sistem HARUS menyediakan pilihan bahasa: Indonesia (default), Inggris, Mandarin, Jepang | Must Have |
| FR-LANG-002 | Pengguna HARUS dapat mengganti bahasa kapan saja tanpa kehilangan posisi/konteks halaman | Must Have |
| FR-LANG-003 | Elemen UI statis (tombol, label), nama halaman, nama situs, dan nama kategori HARUS mengikuti bahasa terpilih (i18n) | Should Have |

### 5.5 Akses via Kode QR

| ID | Requirement | Prioritas |
|---|---|---|
| FR-QR-001 | Setiap POI HARUS memiliki URL/identifier unik yang dapat dituju langsung dari kode QR fisik | Must Have |
| FR-QR-002 | Membuka URL POI langsung HARUS menampilkan halaman detail POI terkait. Khusus kunjungan pertama (perangkat belum onboarding): onboarding (pilih bahasa + izin GPS) ditampilkan lebih dulu, lalu otomatis lanjut ke detail POI yang discan | Must Have |
| FR-QR-003 | Sistem HARUS menyediakan scanner QR built-in di frontend untuk membuka detail POI langsung dari perangkat pengguna | Should Have |
| FR-QR-004 | Sistem TIDAK PERLU menyediakan fitur generate QR code — ini tanggung jawab UNSOED (lihat OOS-004) | - |

### 5.6 Rute Wisata

| ID | Requirement | Prioritas |
|---|---|---|
| FR-ROUTE-001 | Sistem HARUS menghitung rute walking dari posisi pengguna (geolocation) menuju satu POI terpilih | Must Have |
| FR-ROUTE-002 | Sistem HARUS menyediakan fallback start POI bila izin lokasi tidak diberikan: tanpa posisi pengguna, rute dimulai dari POI pertama pada daftar (2–10 identifier) | Should Have |
| FR-ROUTE-003 | Rute HARUS mengikuti jalur pejalan kaki nyata via OpenRouteService profil `foot-walking`, bukan garis lurus antar titik | Must Have |
| FR-ROUTE-004 | Sistem HARUS menampilkan polyline rute, jarak, dan estimasi waktu tempuh | Must Have |
| FR-ROUTE-005 | Sistem HARUS menghitung rute multi-POI (berdasarkan kategori atau semua POI) dengan nearest neighbor dari POI terdekat ke pengguna | Must Have |
| FR-ROUTE-006 | Sistem HARUS menampilkan rute multi-POI sebagai satu polyline beserta jarak total | Must Have |
| FR-ROUTE-007 | Kalkulasi nearest neighbor HARUS dilakukan client-side. Backend hanya menyediakan geometry rute, bukan penentuan urutan POI | Must Have |
| FR-ROUTE-008 | Jika ORS gagal/kuota habis, sistem HARUS mencoba OSRM (geometry mengikuti jalan, durasi dihitung ulang 4,5 km/jam); jika tetap gagal, menampilkan garis lurus. Setiap tingkat ditandai lewat `source` dan label "rute perkiraan" yang sesuai | Must Have |

### 5.7 Backend API

| ID | Requirement | Prioritas |
|---|---|---|
| FR-API-001 | Backend HARUS menyediakan endpoint read-only untuk daftar POI | Must Have |
| FR-API-002 | Backend HARUS menyediakan endpoint read-only untuk detail satu POI | Must Have |
| FR-API-003 | Backend HARUS menyediakan endpoint read-only untuk narasi POI per bahasa | Must Have |
| FR-API-004 | Backend HARUS menyediakan endpoint read-only untuk daftar kategori | Should Have |
| FR-API-005 | Kecuali like (CR-001), backend TIDAK memerlukan endpoint tulis (create/update/delete) publik — data konten dikelola langsung di database oleh developer | Must Have |
| FR-API-006 | Backend TIDAK memerlukan sistem autentikasi/login pada rilis 0.1.0 ini | - |
| FR-API-007 | Backend HARUS menyediakan endpoint read-only `GET /api/v1/rute?poi=...` (parameter opsional `origin=lat,lng` sebagai titik awal rute) untuk mengambil geometry rute walking dari OpenRouteService; API key tidak boleh dikirim ke frontend | Must Have |
| FR-API-008 | Backend HARUS menyediakan endpoint read-only `GET /api/v1/rute/matrix?origin=lat,lng` yang mengembalikan jarak dan waktu jalan kaki ke setiap POI dari satu request ORS Matrix; bila ORS gagal, backend memakai haversine 4,5 km/jam dengan penanda sumber | Must Have |
| FR-API-012 | Backend TIDAK menyediakan endpoint pencarian POI terdekat — nearest neighbor dihitung client-side | - |
| FR-API-009 | Backend HARUS menyediakan `PUT /api/v1/poi/:identifier/like` (CR-001) dengan header `X-Visitor-Id` wajib; idempoten untuk visitor yang sama | Must Have |
| FR-API-010 | Backend HARUS menyediakan `DELETE /api/v1/poi/:identifier/like` (CR-001) dengan header `X-Visitor-Id` wajib untuk membatalkan like | Must Have |
| FR-API-011 | Response POI HARUS menyertakan `like_count` dan `liked_by_me` (turunan dari tabel `poi_like`, bukan kolom tersimpan) — `liked_by_me` bernilai `false` bila `X-Visitor-Id` tidak dikirim | Must Have |

### 5.8 Katalog POI & Progress Kunjungan

| ID | Requirement | Prioritas |
|---|---|---|
| FR-SPOT-001 | Sistem HARUS menyediakan halaman katalog/daftar seluruh POI dengan pencarian (search) | Should Have |
| FR-SPOT-002 | Sistem HARUS menyediakan filter daftar POI berdasarkan kategori | Should Have |
| FR-VISIT-001 | Sistem HARUS mencatat kunjungan POI **hanya** saat pengguna berada di dalam polygon geofence (dwell ~2 detik, akurasi GPS ≤12 m) dan menampilkan progress kunjungan di Beranda. Membuka halaman detail (dari QR, Beranda, atau Peta) TIDAK menandai kunjungan | Should Have |

## 6. Model Pengelolaan Konten

Karena tidak ada CMS pada rilis 0.1.0 ini, pengelolaan konten dilakukan dengan cara berikut:

| ID | Ketentuan |
|---|---|
| CONTENT-001 | Pihak UNSOED menyediakan seluruh materi (data POI, koordinat, narasi, terjemahan 4 bahasa, gambar, audio guide, metadata) dalam bentuk file (dokumen/spreadsheet/media) |
| CONTENT-002 | Tim pengembang melakukan integrasi/pemetaan konten tersebut ke database secara langsung (migration/seed script), bukan melalui form/dashboard |
| CONTENT-003 | Proses penerjemahan, produksi audio, dan validasi isi konten menjadi tanggung jawab pihak UNSOED |
| CONTENT-004 | Perubahan konten pasca-launch (menambah/mengubah POI) memerlukan keterlibatan developer secara teknis (bukan self-service), kecuali di masa depan dikembangkan CMS terpisah (Change Request/Fase 2) |

## 7. Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-001 | Waktu muat halaman awal wajar pada koneksi 4G (idealnya <3 detik) |
| NFR-002 | Database tidak boleh diekspos langsung ke publik (hanya diakses via backend) |
| NFR-003 | Kredensial (database, dsb) disimpan sebagai environment variables, tidak hardcoded |
| NFR-004 | Input pada API publik divalidasi untuk mencegah injection/abuse |
| NFR-005 | Rate limiting diterapkan pada seluruh endpoint publik (terminologi global 60 req/menit; CR-001: like anonim dapat dimanipulasi dengan visitor baru — risiko diterima untuk rilis 0.1.0) |
| NFR-006 | Security headers standar diterapkan pada seluruh response HTTP |
| NFR-007 | Dependency (library) diperbarui secara berkala untuk mitigasi kerentanan keamanan |
| NFR-008 | Kontrak API aktual: 8 path / 9 operasi (`GET /health` + 6 GET + `PUT`/`DELETE like`), 4 tabel database — rujuk `docs/openapi.yaml` dan `docs/db-schema.sql` |

## 8. Data yang Harus Disediakan Klien (UNSOED)

| ID | Item | Keterangan |
|---|---|---|
| DATA-001 | Data POI & koordinat | Termasuk kategori dan identifier tiap titik |
| DATA-002 | Narasi Bahasa Indonesia (final) | Teks toponimi per POI |
| DATA-003 | Terjemahan Bahasa Inggris, Mandarin, Jepang (tervalidasi) | Per POI |
| DATA-004 | Gambar/galeri per POI | Resolusi memadai untuk web |
| DATA-005 | Rekaman audio guide 4 bahasa per POI | Format MP3/WAV. Saat ini 48/48 narasi sudah punya audio TTS sementara (MP3/M4A); audio narator asli UNSOED masih ditunggu (lihat `docs/konten-swap.md`) |
| DATA-006 | Metadata pendukung lain | Sesuai kebutuhan konten |
| DATA-007 | Domain institusi (jika ada) | Untuk konfigurasi DNS produksi |

## 9. Pembagian Tanggung Jawab

| Tim Pengembang | Pihak UNSOED |
|---|---|
| Analisis teknis, UI/UX, frontend, backend, database, integrasi konten & multibahasa, integrasi audio, integrasi kode QR (URL saja), integrasi rute (OpenRouteService), deployment, testing, dokumentasi | Data POI, koordinat, narasi, konten multibahasa, gambar, audio, validasi konten, kode QR fisik (cetak+pasang), domain institusi, akses yang diperlukan untuk deployment |

## 10. Glosarium

- **POI**: Point of Interest, titik lokasi bersejarah di peta.
- **PWA**: Progressive Web App — web app yang bisa diinstal seperti aplikasi native tanpa app store.
- **i18n**: Internationalization, mekanisme mendukung banyak bahasa dalam satu aplikasi.
- **OpenRouteService (ORS)**: layanan routing berbasis OpenStreetMap dari HeiGIT dengan profil `foot-walking`. Geometry diambil backend memakai `ORS_API_KEY`; urutan POI tetap dihitung client-side.
- **Nearest neighbor**: Pendekatan penyusunan urutan POI pada rute multi-POI dengan selalu memilih POI terdekat yang belum dikunjungi.
- **Rilis 0.1.0**: versi publik pertama dengan fitur inti saja.