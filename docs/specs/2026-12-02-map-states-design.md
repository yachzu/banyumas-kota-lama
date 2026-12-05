# Desain — Map Page: 4 state FigCraft, drawer, animasi, modal

Tanggal: 2026-12-02
Status: Disetujui

## Intent

`MapPage` sudah fungsional (marker, pencarian, rute via `?poi=`) tetapi tampilannya belum mengikuti frame FigCraft: peta masih di dalam kartu ber-margin, pencarian jadi baris di atas peta, tidak ada tombol mengambang, dan hasil pilih marker hanya panel teks. Selaraskan ke empat state (`Map Main/Idle`, `Map On Search Bar Open`, `Map On Bottom Drawer Open`, `Map On Notifiaction active`) plus dua modal (`Focused Location Warning`, `Route Off Warning`) yang ada di File FigCraft, tanpa mengubah kontrak API/backend.

Tema gelap **tidak** dikerjakan pada sesi ini (frame dark memakai `#333333` mentah dan tidak konsisten dengan variable `Surface raised` `#1C2421`).

## Approaches

1. **Peta full-bleed + overlay absolute di satu halaman — dipilih.** Leaflet mengisi seluruh area di atas `BottomNav`; pill pencarian, tombol mengambang, drawer, notifikasi, dan modal adalah lapisan `absolute`/`fixed`. Paling dekat dengan frame dan tidak menambah route baru.
2. Peta tetap di dalam kartu `rounded-card` + drawer di bawah, hanya mengganti panel teks — ditolak: frame jelas full-bleed 402×799.
3. Pindahkan peta ke sheet terpisah dengan router state sendiri — ditolak: menambah kompleksitas tanpa manfaat, `MapPage` tetap satu halaman.

Hasil pencarian: **filter marker live** (opsi A), tanpa sheet daftar — peta adalah medium pencariannya dan `SpotPage` sudah menjadi daftar.

## Alur rute (dikunci 2026-12-02)

- Rute satu situs = **user → situs**. Dimulai dari tombol "Mulai perjalanan" di drawer.
- Rute kategori = **user → terdekat → … → terjauh**, satu polyline, urutan nearest-first dihitung client-side. Tanpa GPS: urutan abjad dan rute mulai dari POI pertama.
- Beranda: kartu kategori memakai urutan nearest-first untuk estimasi dan URL; kartu rekomendasi menuju `/map?poi=<id>` (drawer + fokus, rute belum digambar).
- Detail Situs: "Rute wisata" menuju `/map?poi=<id>`; bila preferensi Google Maps atau izin lokasi ditolak, membuka tautan `google.com/maps/dir`.
- Progres rute kategori: bar ringkas (jumlah situs, situs berikutnya, jarak/durasi, pill `n/total`), sheet daftar berurutan dengan badge angka dan tanda ✓, badge angka pada pin, "Rute selesai" otomatis saat semua terkunjungi. Frame FigCraft: `Bar Single Route`, `Bar Multiple Route`, `Bar Multiple Route - List Open`, `Bar Multiple Route - Finished` (tiga frame draft lama `Map Route Bar/Sheet/Arrived` dihapus 2026-12-03).
- `RouteBar` tunggal untuk single & multiple (frame `Bar Single Route` & `Bar Multiple Route`): radius 34, padding 20, gap teks 5, meta 2 item (single) atau 3 item + pill `n/total` & chevron (multiple); daftar situs dari chevron memakai gaya `Map Route Sheet`.
- Meta bar (single & multiple) menampilkan **total tetap** dari `GET /api/v1/rute/matrix?origin=lat,lng` (CR-003) untuk `origin` snapshot saat rute dimulai; nilainya tidak berubah saat pengguna berjalan. Bila matrix tidak tersedia, bar memakai `distance_m`/`duration_s` dari `GET /api/v1/rute`. Daftar situs menampilkan **sisa jarak ke tiap situs** dari posisi pengguna sekarang mengikuti polyline (`remainingFromStopDistances`/`remainingDistancesToStops`), situs yang sudah terlewati = `0.00 km` (garis lurus hanya bila geometri belum ada, `- km` tanpa GPS), badge 24px dengan angka untuk yang belum dikunjungi dan centang 16px untuk yang sudah, jarak per baris di kanan, tanpa chip "Berikutnya"; status selesai tampil sebagai item meta ✓ Selesai, pill `n/total` + chevron tetap.
- Metadata jarak/waktu per situs (card Beranda/Spot, drawer) memakai `GET /api/v1/rute/matrix?origin=...`: satu request ORS Matrix untuk semua POI plus matrix POI→POI. Saat ORS gagal, backend memakai haversine 4,5 km/jam (`source: "straight"`) dan frontend memberi prefiks `≈`. Header kartu kategori menghitung total/kumulatif dari matrix yang sama dengan route bar (CR-003); link "Mulai rute" membawa `&origin=lat,lng` agar angka header dan route bar identik. `≈` tidak dipakai saat data ORS tersedia — perbedaan card vs route bar adalah definisi (jarak langsung vs sisa itinerasi), bukan estimasi.
- Kontrol kanan atas: saat idle tanpa drawer tampil **Cari + Locate**; saat drawer terbuka keduanya disembunyikan; saat route bar tampil (single maupun kategori) hanya **Locate** yang tampil karena pencarian/pindah tujuan sudah tersedia lewat bar dan marker.
- Daftar route bar (multiple) dibuka/diminimalkan dengan transisi `grid-template-rows` 220ms (CSS native, tanpa timer). Daftar tetap ter-mount saat tertutup agar transisi dua arah mulus; tombol situs diberi `tabIndex=-1` dan wrapper `aria-hidden` saat collapse. Chevron berputar 180°. `prefers-reduced-motion` mematikan transisi.
- Preview dev: `?state=single-route`, `?state=route`, `?state=route-list`, `?state=route-done`.
- Preferensi di Tentang: "Buka rute di aplikasi peta" (Peta aplikasi | Google Maps), tersimpan per perangkat.

## Goals

### Idle

- Peta penuh dari tepi ke tepi, tinggi = area di atas `BottomNav` (Leaflet `100%`, tanpa margin/rounded).
- Masuk `/map` bersih memusatkan peta ke **centroid koordinat POI** pada zoom 16 (sekali, setelah layout); konstanta `CENTER` hanya fallback sebelum data POI tersedia.
- Kontainer peta memakai `isolate` agar z-index internal Leaflet (pane 200–700, kontrol 800–1000) tidak menutupi overlay.
- Kontrol zoom bawaan dimatikan (`zoomControl: false`); prefix "Leaflet" pada atribusi dihapus (`setPrefix(false)`), teks "© OpenStreetMap contributors" **tetap** (syarat tile usage policy OSM).
- Dua tombol bulat 50×50 di kanan atas, inset **15px**, gap 10: cari dan locate. `bg-surface-raised`, border `border-line`, `rounded-pill`, ikon lucide 24 `text-muted`.
- Marker POI memakai `L.divIcon` **gaya Google Advanced Markers** (`components/map/marker.ts`): pin 22×32 anchor di ujung, warna lewat kelas CSS (`map-pin--active`, `map-pin--visited`, `map-pin--muted`) dengan transisi 200ms — default merah `#EA4335`; saat rute aktif, pin anggota rute merah dan pin di luar rute netral `#5C6B66`; saat idle dengan drawer, pin lain netral, centang lucide-style pada cakram putih saat terkunjungi; badge urutan 24px di luar pin. Tanpa popup Leaflet (drawer satu-satunya UI) dan mendukung Enter/Space untuk membuka drawer.
- Posisi pengguna: root `divIcon.user-marker` (20×20, anchor tengah) berisi kerucut arah 44px (rotasi `coords.heading`, disembunyikan bila `null`), `user-marker-ring` dengan animasi pulse 2.4s (skala 0.6→3.2, border biru solid), dan `user-marker-dot` 14px `#4285F4` dengan ring putih 3px; lingkaran akurasi dinamis (radius = `accuracy` meter, biru marker) bila `10m ≤ accuracy < 50m` (FR-MAP-003). Marker non-interaktif.

### Search

- Pill 362px (full width − 15px kiri/kanan), tinggi **50**, radius **16**, `bg-surface`, border, padding 14/16, gap 10: ikon cari 20px, input 15px, tombol X 20px.
- Dua tombol kanan **slide keluar ke kanan** saat pill terbuka, slide masuk saat tertutup (stagger 30ms).
- Tutup lewat X, slide ke atas, atau tap di luar pill.
- Query kosong → semua marker; tidak cocok → satu baris `map.searchEmpty` di bawah pill.

### Drawer

- Muncul saat marker di-tap. Sheet 402px lebar (full), radius atas 24, `bg-surface`, border, padding 10/15, gap 10, menempel di atas `BottomNav`.
- Isi berurutan: grabber 50×3 (`bg-muted/50`), gambar 370×250 radius 14 (fallback `bg-danger`), kategori 12px muted, judul 18px Medium truncate 1 baris, meta 12px (ikon rute + jarak, ikon timer + menit), tombol play audio bulat 45 `bg-accent` di kanan, deskripsi 12px clamp 6 baris, CTA "Mulai perjalanan" (`bg-accent-soft`) + "Detail situs" (`bg-surface-raised`), keduanya tinggi 40, radius 14.
- Satu mode saja (full). Ketika rute satu situs dimulai, drawer **slide keluar** lalu digantikan **`RouteBar` varian single** (frame `Bar Single Route`: radius 34, padding 20, tinggi hug, gap teks 5px; urutan kategori → nama → baris meta berikon (rute + jarak, timer + menit), X 24 `text-muted`).
- Tap bar membuka kembali drawer (rute tetap), X mengakhiri rute dan kembali idle.
- Tutup drawer: swipe ke bawah (ambang 80px) atau tap di luar sheet. Tidak ada tombol close (sesuai frame).

### Rute

- Rute **tidak** otomatis saat marker dipilih. "Mulai perjalanan" → drawer slide keluar + `RouteBar` muncul + rute digambar. Saat rute aktif, CTA pada drawer situs lain berlabel "Ubah tujuan".
- Origin = koordinat pengguna, dikirim sebagai `?origin=lat,lng` (backend menerima 1–10 identifier POI bila origin ada). Tanpa GPS: rute mulai dari POI pertama (2–10 identifier).
- Setelah rute ada, `fitBounds` memakai **klaster situs** (koordinat POI), bukan seluruh geometri sampai origin: GPS penguji bisa 20 km dari Banyumas dan tidak boleh mengecilkan klaster menjadi beberapa piksel. Titik user ikut dimasukkan hanya bila jaraknya ≤1,5 km dari situs terdekat; rute satu situs memakai `setView` ke situs bila user jauh. Padding `[24,24]` / `[24, 114]` untuk kategori dan `[24, 140]` untuk rute satu situs. `invalidateSize()` dipanggil sebelum fit. View hasil fit disimpan di `sessionStorage` per `routeKey` dan dipulihkan saat `MapPage` di-mount ulang (mis. kembali dari Detail Situs), sehingga fit hanya terjadi sekali per rute. Rute kategori dari Beranda membawa `origin` di URL; `MapPage` memakai origin itu untuk pengurutan dan permintaan rute, sehingga total header dan bar berasal dari snapshot yang sama.
- Marker memakai `L.divIcon`; class `leaflet-div-icon` bawaan Leaflet dinetralkan (`background: transparent; border: 0`) untuk `.map-pin-wrap` dan `.user-marker`. State marker (visited/muted/active) diterapkan ulang setiap kali marker dibangun ulang, sehingga centang dan warna netral tidak hilang.
- Rute multi-POI dari Beranda (`/map?poi=a,b`) tetap menampilkan bar ringkas (nama → nama, jarak, durasi) di atas `BottomNav` dengan tombol tutup yang menghapus parameter.
- Izin lokasi ditolak + "Mulai perjalanan" → **Route Off Warning Modal**, tanpa rute (deviasi sadar dari FR-ROUTE-002; rute multi-POI dari Beranda `/map?poi=a,b` tetap berjalan tanpa lokasi pengguna).

### Modal

- Dua modal berbagi satu komponen: 325×237, radius 24, `bg-surface`, border, padding 20/25, gap 25, ikon 80, judul 20px Medium, body 12px Medium muted, rata tengah.
- **Focused Location Warning** (`map-pin-off`): tombol locate ditekan saat izin lokasi ditolak/tidak didukung.
- **Route Off Warning** (`route-off`): "Mulai perjalanan" ditekan saat izin lokasi ditolak.
- Scrim `rgba(0,0,0,.4)` (tidak ada di desain, ditambahkan karena dialog harus memblokir peta), kartu center horizontal + vertikal viewport, tap scrim menutup. `role="dialog"`, `aria-modal="true"`, `aria-labelledby`.
- GPS masih *acquiring* bukan alasan modal — tombol locate cukup berputar, dan "Mulai perjalanan" nonaktif sampai posisi pertama masuk.
- Fokus dipindah ke kartu modal saat muncul, Escape menutup lapisan teratas (modal > pencarian > sheet), dan fokus kembali ke elemen sebelumnya.

### Notifikasi geofence

- Kartu 56px, radius 16, `bg-surface`, border, padding 10/15, gap 15, ikon bell 24 + teks 14px Medium sampai 2 baris.
- Teks `map.notifEnter` = "Anda sedang berada di kawasan {nama}". Durasi **5000ms**.
- Bunyi dua nada via Web Audio API (tanpa file aset). Best-effort: kalau browser menolak, senyap tanpa error.
- Tetap global di `App` (bukan map-only) karena penandaan kunjungan geofence memengaruhi progress di Beranda.

### Animasi

| Komponen | Masuk | Keluar |
|---|---|---|
| Pill pencarian | slide dari atas (-120%) + fade 200ms | slide ke atas + fade 160ms |
| Tombol cari/locate | slide dari kanan (translateX 120%) + fade, stagger 30ms | slide ke kanan + fade 160ms |
| Drawer | translateY(100%) → 0, 260ms `cubic-bezier(.32,.72,0,1)` | swipe ikut jari; lepas → 200ms ke bawah |
| Single Route Bar | pop: scale .92→1 + translateY(8px)→0 + fade, 180ms `cubic-bezier(.2,.8,.2,1)`, **setelah drawer selesai keluar** | slide down 160ms |
| Tap bar → drawer | bar slide down 160ms, lalu drawer slide in 260ms | — |
| Modal | scrim fade 150ms; kartu scale .96→1 + translateY(4px)→0 + fade 180ms | scale → .98 + fade 140ms |
| Notifikasi | slide -12px + fade 200ms | fade 160ms lalu unmount |
| Marker terpilih | scale 1→1.15 150ms | kembali 150ms |
| Tombol locate | ikon berputar + pulse ring selama GPS belum ada | — |
| Polyline rute | fade-in 300ms | — |

Semua CSS/keyframes di `src/index.css` (pola `animate-*` yang sudah ada), tanpa dependency baru. `prefers-reduced-motion` mematikan transform (durasi 1ms agar `animationend` tetap terpanggil).

## Non-goals / Anti-goals

- Tema gelap (frame dark tidak dipakai).
- Perubahan `BottomNav` (64px/12px tetap; desain 75px/14px dicatat sebagai selisih global).
- Perubahan backend, API, schema, `PoiCard`, `PoiDetailPage`.
- Drag-to-dismiss pada modal, daftar hasil pencarian, scrim pada drawer/search.
- Library animasi apa pun (framer-motion, vaul).

## Constraints

- React 19 + TypeScript + Vite 8, Tailwind v4 + token `src/styles/tokens.css`, Leaflet + OSM.
- Empat bahasa `id`, `en`, `cn`, `jp`; parity kunci dijaga `src/i18n/index.test.ts`.
- Mobile-first baseline 360px, container `max-w-[800px]` tetap.
- `npm test`, `npm run lint`, `npm run build` hijau dari `app/frontend`.
- Conventional commits, branch fitur di-PR ke `development`.

## Kunci i18n baru

`map.close`, `map.searchEmpty`, `map.locate`, `map.startJourney`, `map.detail`, `map.playAudio`, `map.pauseAudio`, `map.notifEnter` (`{nama}`), `map.focusedLocationTitle`, `map.focusedLocationBody`, `map.routeOffTitle`, `map.routeOffBody`.

## Catatan implementasi 2026-12-02

- Sheet berada di dalam area peta yang memakai `overflow-hidden`, jadi animasi masuk tidak melintasi `BottomNav`. Mode peek sudah dihapus; tinggi drawer mengikuti konten terukur.
- Satu `?poi=<id>` membuka drawer + memfokuskan marker (peta digeser agar marker di tengah area yang terlihat), tanpa rute.
- Scrim hanya saat sheet terbuka; saat drawer tertutup dan `RouteBar` tampil, peta interaktif penuh.
- Fit peta memakai geometri rute saja; titik GPS yang jauh tidak lagi mengecilkan rute.
- Marker: pin 22×32 dengan warna sebagai state CSS — **default merah** (`#EA4335`), netral (`#5C6B66`) hanya lewat `map-pin--muted` untuk pin lain ketika ada yang difokus; glyph berupa titik putih saat belum dikunjungi dan cakram putih + centang (warna = warna pin) saat terkunjungi; transisi `fill/stroke` 200ms; badge angka saat rute kategori; dot pengguna 14px + kerucut arah.

## Yang tersisa untuk implementer

- Eksekusi `docs/plans/2026-12-02-map-states.md` dengan TDD.
