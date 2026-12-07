# Image Lightbox — Design

Tanggal: 6 Desember 2026
Status: disetujui, diimplementasikan di `feat/image-lightbox`; audit fixes,
preload, dan animasi slide di `feat/image-lightbox-polish`.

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
| Pinch dua jari | Skala 1×–4×, anchor di titik tengah jari; jari ketiga diabaikan |
| Tombol + / − | Menambah 1,5× secara aditif (1 → 2,5 → 4), dibatasi 1×–4× |
| Drag satu jari saat zoom | Pan, di-clamp agar foto tidak keluar frame |
| Pindah foto / tutup | Skala dan posisi kembali 1× |
| Ganti foto | Slide 200ms dari arah navigasi (next dari kanan, prev dari kiri) + fade |

Foto memakai `object-contain` di atas latar `bg-black/95`, sehingga seluruh
frame terlihat tanpa crop. Counter `n / total` di kiri atas, tombol tutup di
kanan atas, kontrol zoom di bawah. Foto tetangga (`index ± 1`) dipreload saat
lightbox terbuka atau setelah pindah foto, jadi swipe tidak selalu mulai dari
skeleton. Animasi slide dimatikan oleh `prefers-reduced-motion: reduce`.

## Aksesibilitas

- `role="dialog"`, `aria-modal="true"`, `aria-label` nama situs.
- Focus trap (Tab/Shift+Tab), fokus awal ke dialog, fokus kembali ke pemicu
  saat ditutup.
- Escape dan tap area kosong menutup. Area kosong mencakup header, footer,
  gutter stage, dan letterbox di sekitar foto; tap tepat di foto tidak menutup.
- Scroll `html` dan `body` dikunci selama dialog terbuka, lalu dikembalikan.
  `overflow: hidden` menutup mayoritas browser; Safari iOS lama masih bisa
  memantulkan halaman di belakang overlay (batas yang diterima untuk rilis 0.1.0).
- Label i18n `common.close`, `common.previous`, `common.next`,
  `common.zoomIn`, `common.zoomOut` di empat bahasa.

## File

- `app/frontend/src/components/ImageLightbox.tsx` — dialog, navigasi, zoom/pan,
  animasi slide, preload.
- `app/frontend/src/index.css` — keyframe `lightbox-next` / `lightbox-prev` dan
  aturan reduced-motion.
- `app/frontend/src/components/PoiImage.tsx` — prop `fit` (`cover` default,
  `contain` untuk lightbox).
- `app/frontend/src/pages/PoiDetailPage.tsx` — thumbnail jadi button dan
  merender lightbox.

## Keputusan

- **Animasi di wrapper terpisah:** slide memakai `transform` pada wrapper
  `lightbox-slide`, sedangkan pan/zoom memakai `transform` di
  `lightbox-zoomable`. Menaruh keduanya di elemen yang sama akan saling
  menimpa.
- **Preload memakai `new Image()`:** browser men-dedupe dengan `<img>` yang
  menyusul, tanpa dependency dan tanpa `<link>` tambahan di DOM.
- **Kenapa bukan library zoom:** kebutuhan satu layar; Pointer Events cukup dan
  tidak menambah dependency.
- **Kenapa clamp memakai ukuran kotak:** `object-contain` membuat rect foto
  lebih kecil dari kotak pada foto portrait. Batas pan dihitung dari setengah
  kotak, jadi foto portrait yang di-zoom masih bisa menyisakan sedikit tepi
  kosong. Cukup untuk rilis 0.1.0; ukur rect `img` bila suatu saat terasa.
- **Tidak ada hero trigger:** hero sudah 1200px dan menjadi bagian carousel;
  mengetuknya akan bentrok dengan swipe carousel.

## Non-goals

- Unduh/simpan gambar, share, caption per foto, dan thumbnail strip di dalam
  lightbox.
- Zoom yang tersimpan antar foto atau antar kunjungan.
