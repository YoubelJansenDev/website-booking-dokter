# Design System — Booking Dokter

> Aturan tampilan website. Agent **wajib** memakai token di bawah dan tidak boleh memakai warna, font, atau ukuran di luar daftar ini tanpa persetujuan.

## 1. Prinsip

- **Bersih dan lega:** banyak ruang kosong, latar putih, satu aksen biru.
- **Ramah:** sudut membulat, kalimat singkat dan hangat.
- **Jelas:** satu aksi utama per layar, kontras tinggi, mudah dibaca.
- **Mobile-first:** rancang untuk layar HP dulu, lalu desktop.

Inspirasi: konsep "Mosa Health" (kartu membulat, biru kobalt, tipografi besar, aksen hangat kecil).

## 2. Warna

**Primary: putih. Secondary: biru.**

| Token | Hex | Pemakaian |
|-------|-----|-----------|
| `--color-bg` | `#FFFFFF` | Latar utama halaman, kartu |
| `--color-surface` | `#F6F7FB` | Latar section selang-seling, input, area abu lembut |
| `--color-primary-blue` | `#2D3FE0` | Tombol utama, link, elemen aktif, ikon aksen |
| `--color-primary-blue-hover` | `#2433B8` | Hover/pressed tombol biru |
| `--color-deep` | `#121845` | Teks judul, footer/section gelap |
| `--color-lilac` | `#DEDBFF` | Badge, highlight lembut, slot terpilih (latar) |
| `--color-accent` | `#FFB08F` | Aksen kecil saja (notifikasi, status penting). **Maksimal 5% tampilan** |
| `--color-text` | `#121845` | Teks utama |
| `--color-text-muted` | `#5B6080` | Teks sekunder |
| `--color-border` | `#E4E6F2` | Garis tepi kartu dan input |

Status:

| Status | Warna teks | Latar |
|--------|-----------|-------|
| Berhasil / `checked_in` | `#0F7B4F` | `#E3F6EC` |
| Menunggu / `confirmed` | `#2D3FE0` | `#DEDBFF` |
| Dibatalkan / error | `#B42318` | `#FDECEA` |

Aturan:
- Rasio kontras teks minimal 4.5:1.
- Jangan memakai warna sebagai satu-satunya penanda status; sertakan teks atau ikon.
- Mode gelap tidak termasuk MVP.

## 3. Tipografi

| Peran | Font | Ukuran (mobile → desktop) | Berat |
|-------|------|---------------------------|-------|
| Display / hero | Instrument Sans | 36 → 56 px | 600 |
| Heading H1 | Instrument Sans | 28 → 40 px | 600 |
| Heading H2 | Instrument Sans | 22 → 28 px | 600 |
| Heading H3 | Instrument Sans | 18 → 20 px | 600 |
| Body | Figtree | 16 px | 400 |
| Body kecil / caption | Figtree | 14 px | 400 |
| Tombol / label | Figtree | 15 px | 600 |

- Muat font lewat `next/font` (bukan tag `<link>` manual).
- Tinggi baris body 1.6, heading 1.15 sampai 1.25.
- Hero boleh memakai penekanan kata dengan warna `--color-primary-blue`.

## 4. Spasi, Radius, Bayangan

- Skala spasi (kelipatan 4 px): 4, 8, 12, 16, 24, 32, 48, 64, 96.
- Lebar konten maksimum: 1120 px, padding horizontal 16 px (mobile) / 24 px (desktop).
- Radius: input dan tombol `12px`, kartu `20px`, badge `999px`, modal `24px`.
- Bayangan kartu: `0 1px 2px rgba(18,24,69,0.06), 0 8px 24px rgba(18,24,69,0.06)`. Jangan memakai bayangan gelap tebal.
- Border kartu: 1 px `--color-border`.

## 5. Komponen

### Tombol
- **Primary:** latar `--color-primary-blue`, teks putih, tinggi 48 px, radius 12 px.
- **Secondary:** latar putih, border biru, teks biru.
- **Ghost:** tanpa latar, teks biru.
- **Destructive:** teks/border merah, hanya untuk pembatalan.
- State wajib: hover, focus (ring biru 2 px offset 2 px), disabled (opasitas 50%), loading (spinner, teks tetap).

### Input / Form
- Tinggi 48 px, latar putih, border `--color-border`, radius 12 px.
- Label di atas input, pesan error merah di bawah input, jangan hanya placeholder.
- Fokus: border biru + ring lembut.

### Kartu Dokter
- Foto bulat/rounded, nama (H3), spesialis (badge lilac), tombol "Lihat jadwal".

### Pemilih Tanggal dan Slot Jam
- Tanggal: baris horizontal yang bisa digeser (7 hari ke depan).
- Slot: grid chip 3 kolom (mobile) / 5 kolom (desktop), tinggi 44 px.
  - Tersedia: border biru tipis, teks biru.
  - Terpilih: latar biru, teks putih.
  - Tidak tersedia: abu, dicoret, tidak bisa diklik.

### Badge Status
Pil kecil sesuai tabel status di bagian 2.

### Kartu Booking dan QR
- QR di kartu putih dengan padding 16 px, ukuran 200 px (mobile) / 240 px (desktop), margin sekitar QR putih.
- Kode booking ditampilkan besar di bawah QR, font monospace, ada tombol "Salin".

### Navbar
- Putih, tinggi 64 px, logo kiri, menu kanan. Di mobile menjadi menu hamburger.
- Item aktif: teks biru + garis bawah 2 px.

### Toast dan Dialog
- Toast sukses/error di kanan atas (desktop) atau atas layar (mobile), hilang otomatis 4 detik.
- Pembatalan booking wajib memakai dialog konfirmasi.

## 6. Layout Halaman Kunci

- **Beranda:** hero dua kolom (teks + ilustrasi/foto), bar pencarian dokter, 3 langkah "Cara kerja" dalam kartu, footer deep-indigo.
- **Daftar dokter:** filter di atas (mobile) / sisi kiri (desktop), grid kartu 1/2/3 kolom.
- **Detail dokter:** profil di kiri, pemilih tanggal dan slot di kanan (desktop), ditumpuk di mobile.
- **Detail booking:** kartu QR di tengah, ringkasan di bawahnya.
- **Admin:** tabel booking rapi + kotak input kode di atas. Fokus fungsi, bukan dekorasi.

## 7. Ikon dan Gambar

- Ikon: `lucide-react`, stroke 1.75 px, ukuran 20 atau 24 px.
- Gambar dokter memakai `next/image` dengan `alt` bermakna. Untuk MVP boleh placeholder.
- Logo: teks "Nama Brand" dengan ikon salib sederhana berwarna biru (nama brand ditentukan pemilik project).

## 8. Aksesibilitas

- Semua elemen interaktif bisa dioperasikan dengan keyboard dan punya fokus terlihat.
- Gunakan elemen HTML semantik (`button`, `nav`, `main`, `label`).
- Ukuran target sentuh minimal 44 x 44 px.
- Setiap gambar dan ikon informatif punya teks alternatif.

## 9. Implementasi

- Gunakan Tailwind CSS. Token warna didefinisikan sekali di konfigurasi Tailwind / CSS variables, lalu dipakai lewat class (`bg-primary`, `text-deep`, dst.). Jangan menulis hex langsung di komponen.
- Komponen dasar boleh memakai shadcn/ui, disesuaikan dengan token di atas.
