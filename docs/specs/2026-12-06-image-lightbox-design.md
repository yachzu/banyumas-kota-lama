# Image Lightbox — Design

Tanggal: 6 Desember 2026
Status: disetujui, diimplementasikan di `feat/image-lightbox`

## Intent

Foto di tab Galeri halaman Detail hanya tampil sebagai thumbnail 480px di grid
tiga kolom. Hero sudah menampilkan crop lebar 1200px, jadi yang perlu diperbesar
adalah thumbnail galeri. Ketuk thumbnail membuka penampil fullscreen berisi file
1600px (varian `large`) dengan navigasi dan zoom.

## Scope

- Trigger hanya thumbnail di tab Galeri. Hero tidak dapat diketuk.
- Daftar foto memakai seluruh `poi.galeri_urls`, sama dengan grid — bukan
  carousel yang dibatasi 5 slide.
- Tidak ada dependency baru; gestur memakai Pointer Events.

## Perilaku

| Aksi | Hasil |
|---|---|
| Ketuk thumbnail | Dialog fullscreen pada foto tersebut |
| Tombol prev/next | Pindah foto; berhenti di ujung (tombol disabled), tidak wrap |
| Panah kiri/kanan | Sama dengan prev/next |
| Swipe horizontal saat 1× | Ganti foto (ambang 50px) |
| Double-tap | Zoom 1× ↔ 2,5×, anchor di titik ketuk |
| Pinch dua jari | Skala 1×–4×, anchor di titik tengah jari |
| Tombol + / − | Langkah 1,5×, dibatasi 1×–4× |
| Drag satu jari saat zoom | Pan, di-clamp agar foto tidak keluar frame |
| Pindah foto / tutup | Skala dan posisi kembali 1× |

Foto memakai `object-contain` di atas latar `bg-black/95`, sehingga seluruh
frame terlihat tanpa crop. Counter `n / total` di kiri atas, tombol tutup di
kanan atas, kontrol zoom di bawah.

## Aksesibilitas

- `role="dialog"`, `aria-modal="true"`, `aria-label` nama situs.
- Focus trap (Tab/Shift+Tab), fokus awal ke dialog, fokus kembali ke pemicu
  saat ditutup.
- Escape dan tap backdrop menutup; body scroll dikunci selama dialog terbuka.
- Label i18n `common.close`, `common.previous`, `common.next`,
  `common.zoomIn`, `common.zoomOut` di empat bahasa.

## File

- `app/frontend/src/components/ImageLightbox.tsx` — dialog, navigasi, zoom/pan.
- `app/frontend/src/components/PoiImage.tsx` — prop `fit` (`cover` default,
  `contain` untuk lightbox).
- `app/frontend/src/pages/PoiDetailPage.tsx` — thumbnail jadi button dan
  merender lightbox.

## Keputusan

- **Kenapa bukan library zoom:** kebutuhan satu layar; Pointer Events cukup dan
  tidak menambah dependency.
- **Kenapa clamp memakai ukuran kotak:** `object-contain` membuat rect foto
  lebih kecil dari kotak pada foto portrait. Batas pan dihitung dari setengah
  kotak, jadi foto portrait yang di-zoom masih bisa menyisakan sedikit tepi
  kosong. Cukup untuk MVP; ukur rect `img` bila suatu saat terasa.
- **Tidak ada hero trigger:** hero sudah 1200px dan menjadi bagian carousel;
  mengetuknya akan bentrok dengan swipe carousel.

## Non-goals

- Unduh/simpan gambar, share, caption per foto, dan thumbnail strip di dalam
  lightbox.
- Zoom yang tersimpan antar foto atau antar kunjungan.
