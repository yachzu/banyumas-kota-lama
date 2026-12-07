# Design: Dark Theme dari Palet Warna

Tanggal: 7 Desember 2026 · Branch: `feat/dark-theme`

## Intent

Light theme yang sudah ada diterima apa adanya. Dark theme sebelumnya hanya
menimpa 5 variabel dan sejumlah warna hardcoded tetap terang, sehingga belum
terbaca sebagai tema yang didesain. Palet gelap colorfor.ai dipakai untuk
mengisi dark theme; light theme tidak berubah.

## Keputusan

- Light theme memakai token lama persis: surface `#FFFFFF`, surface-raised
  `#F5F7F6`, text `#14201C`, muted `#5C6B66`, border `#D8DFDC`, accent
  `#CDB26A`, accent-soft `#E8DCB0`, danger `#BB2222`.
- Dark theme memetakan palet gelap ke peran yang sama: surface `#252421`,
  surface-raised `#0F0D09`, text `#E3DECF`, muted `#B3AEA0`, border `#3A3831`,
  accent `#CDB26A`, danger `#DC665B`.
- `accent-soft` tidak ada di palet; dark memakai `#3D3420` agar chip tetap
  terasa hangat dan teks terang terbaca.
- Teks di atas emas memakai `--on-primary` (`#14201C` light, `#252117` dark)
  dan `--on-primary-muted` untuk chip nonaktif di header emas. Tanpa token ini
  `text-ink` akan menjadi terang di dark dan gagal di atas emas.
- Nama token lama (`surface`, `ink`, `muted`, `line`, `accent`, `danger`)
  dipertahankan. Nama palet mentah (`primary`, `secondary`, `accent` peach)
  tidak diekspos karena `accent` di app berarti emas.
- Dark mode hanya menimpa variabel di `[data-theme="dark"]`; tidak ada varian
  `dark:` di komponen.

## Perubahan Pendukung

- Skeleton, kartu, halaman, placeholder foto, Onboarding, Topography, dan
  detail memakai token, bukan warna hardcoded, supaya ikut dark.
- Warna fungsional peta (biru GPS, merah rute, casing `#D8DFDC`) tetap karena
  OSM selalu bertema terang.
- Varian semantic (sage/peach) dan toggle `?palette=` dihapus.

## Kontras

Teks utama, muted, teks di atas emas, dan chip dark lolos AA. Link emas di
light tetap seperti desain lama (di bawah AA); perubahan itu sengaja tidak
dilakukan karena light harus identik.
