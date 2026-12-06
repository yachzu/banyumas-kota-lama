# State Pratinjau (Dev Only)

Semua state di bawah hanya aktif di build development (`vite dev` / `vitest`).
Di produksi parameter diabaikan.

## Cara pakai

1. Buka halaman, klik chip **DEV** di kiri bawah (di atas navigasi).
2. Pilih state. URL ikut berubah, jadi state bisa di-bookmark/dibagikan. Chip DEV
   berubah warna dan menampilkan titik saat ada state aktif — kalau gambar/UI terlihat
   aneh, cek dulu chip ini sebelum menganggapnya bug.
3. **Normal** menghapus `state` dan `preview` dari URL.

## State data (semua halaman yang mengambil data)

Berlaku untuk Home, Spot, Detail Situs, dan Map karena dicegat di `api/client.ts`.

| `?state=` | Efek |
|---|---|
| `loading` | Request ditahan 2 detik → skeleton halaman |
| `slow` | Request ditahan 8 detik → skeleton bisa diamati |
| `empty` | `/poi` dan `/kategori` mengembalikan list kosong |
| `network` | `TypeError` → kartu error "gagal terhubung" |
| `server` | HTTP 500 → kartu error "server bermasalah" |
| `generic` | Payload rusak → kartu error umum |

Contoh: `/home?state=slow`, `/spot?state=empty`, `/map?state=network`.

`empty` hanya memengaruhi endpoint daftar (`/poi`, `/kategori`), jadi pakai di Home,
Spot, atau Map. Detail Situs tidak punya daftar; untuk melihat kegagalannya pakai
`network`, `server`, atau `generic`.

## State gambar (`?state=image-…`)

Berlaku untuk semua `<PoiImage>` — kartu Home/Spot, drawer Peta, hero dan grid
Detail. Dipaksa lewat `src/dev/imageState.ts`, bukan lewat API.

| `?state=` | Efek |
|---|---|
| `image-loading` | Semua gambar tampil sebagai skeleton (seolah sedang diunduh) |
| `image-error` | Semua gambar tampil sebagai placeholder rusak (ikon gambar tercoret) |

Contoh: `/home?state=image-error`, `/poi/kota-lama-banyumas?state=image-loading`.
Di build produksi parameter ini diabaikan.

## State per halaman

| Halaman | Nilai `?state=` |
|---|---|
| `/map` | `search`, `drawer`, `peek`, `notif`, `focused`, `routeoff`, `route`, `route-list`, `route-done` |
| `/scan` | `warning`, `requesting`, `denied`, `scan` |
| `/home` | `?preview=truncate` (nama panjang di kartu populer) |

State halaman dan state data memakai parameter yang sama (`state`) tetapi
namanya tidak pernah bertabrakan. Parameter lain (`poi`, `origin`, `view`,
`kategori`, `design`) dipertahankan saat chip diklik.

## Lainnya

- `?design=1` → overlay referensi FigCraft (`DesignOverlay`).
- `?origin=lat,lng` dan `?poi=a,b,c` → memaksa posisi/daftar situs di Map.
