# PRD — Booking Dokter (MVP Fitur 1)

> Dokumen ini adalah sumber kebenaran untuk **apa** yang dibangun. Agent tidak boleh menambah fitur di luar scope tanpa persetujuan pemilik project.

## 1. Ringkasan Produk

Website kesehatan sederhana (terinspirasi Halodoc) tempat pasien bisa **memesan jadwal bertemu dokter** pada jam tertentu. Setelah booking, pasien mendapat **QR dummy** yang dipindai di klinik; admin klinik memverifikasi QR dan memberi **nomor antrian**.

Project dikerjakan bertahap per fitur dengan pendekatan MVP.

| Fase | Fitur | Status |
|------|-------|--------|
| 1 | Booking dokter (pilih jam) + QR + verifikasi admin | **Scope dokumen ini** |
| 2 | Pesan obat sesuai resep dokter | Belum, jangan dikerjakan |
| 3 | Hal lain (pembayaran, chat, dll) | Belum, jangan dikerjakan |

## 2. Tujuan

- Pasien bisa mencari dokter, memilih tanggal dan jam, lalu booking dalam beberapa langkah.
- Pasien punya bukti booking (kode + QR) yang bisa ditunjukkan di klinik.
- Admin klinik bisa memverifikasi booking dan memberi nomor antrian.
- Project menjadi sarana belajar: kode harus mudah dibaca dan dipahami.

## 3. Bukan Tujuan (Out of Scope Fase 1)

- Pembayaran, chat/video call dokter, resep, dan pemesanan obat.
- Antrian real-time (WebSocket, notifikasi "berangkat sekarang").
- Aplikasi mobile native. Hanya website responsif.
- Panel dokter. Data dokter dikelola lewat seed SQL.
- Login sosial (Google, dll) dan verifikasi email.
- GraphQL. API memakai REST.

## 4. Pengguna

| Peran | Deskripsi | Kemampuan |
|-------|-----------|-----------|
| Pasien (`patient`) | Pengguna umum | Daftar, login, cari dokter, booking, lihat dan batalkan booking, lihat QR |
| Admin (`admin`) | Petugas klinik | Login, lihat daftar booking, verifikasi kode booking, memberi nomor antrian |

## 5. User Stories

**Pasien**
1. Sebagai pasien, saya ingin mendaftar dan login agar booking saya tersimpan.
2. Sebagai pasien, saya ingin mencari dokter berdasarkan spesialis dan nama.
3. Sebagai pasien, saya ingin melihat jam praktik yang masih tersedia pada tanggal tertentu.
4. Sebagai pasien, saya ingin memilih jam lalu mengonfirmasi booking dengan keluhan singkat.
5. Sebagai pasien, saya ingin melihat QR dan kode booking untuk ditunjukkan di klinik.
6. Sebagai pasien, saya ingin melihat riwayat booking dan membatalkan booking yang belum diverifikasi.

**Admin**
1. Sebagai admin, saya ingin login ke halaman admin.
2. Sebagai admin, saya ingin melihat daftar booking per tanggal.
3. Sebagai admin, saya ingin memindai atau memasukkan kode booking untuk memverifikasi kedatangan pasien.
4. Sebagai admin, saya ingin sistem memberi nomor antrian otomatis setelah verifikasi.

## 6. Alur Utama

```
Pasien login → cari dokter → pilih tanggal → pilih jam → isi keluhan → konfirmasi
   → booking dibuat (status: confirmed) + kode & QR muncul
   → pasien datang ke klinik & menunjukkan QR
   → admin scan / input kode → verifikasi
   → status: checked_in + nomor antrian diberikan
```

## 7. Status Booking

| Status | Arti | Transisi berikutnya |
|--------|------|---------------------|
| `confirmed` | Booking dibuat, belum datang ke klinik | `checked_in`, `cancelled` |
| `checked_in` | Diverifikasi admin, nomor antrian diberikan | (final untuk fase 1) |
| `cancelled` | Dibatalkan pasien | (final) |

## 8. Aturan Bisnis

1. Satu slot hanya bisa dibooking oleh satu pasien (tidak boleh double booking, termasuk saat dua orang menekan tombol bersamaan).
2. Slot di masa lalu tidak bisa dibooking.
3. Pasien hanya bisa membatalkan booking miliknya yang berstatus `confirmed`. Slot kembali tersedia setelah dibatalkan.
4. Satu pasien tidak boleh punya dua booking aktif pada waktu (jam) yang sama.
5. Nomor antrian bersifat per dokter per hari, dimulai dari 1, bertambah satu setiap verifikasi.
6. Kode booking acak dan unik (contoh: `BK-7F3K9Q`). **QR hanya berisi kode, bukan data pasien.**
7. Kode booking yang sudah `checked_in` atau `cancelled` tidak bisa diverifikasi lagi.
8. Durasi slot default 30 menit.

## 9. Halaman (Website)

**Publik**
- `/` Beranda: hero, pencarian dokter, cara kerja singkat.
- `/doctors` Daftar dokter + filter spesialis dan pencarian nama.
- `/doctors/[id]` Detail dokter + pilih tanggal dan jam.
- `/login`, `/register`

**Pasien (perlu login)**
- `/booking/confirm` Ringkasan + isi keluhan + konfirmasi.
- `/bookings` Riwayat booking.
- `/bookings/[id]` Detail booking + QR + tombol batal.

**Admin (perlu login admin)**
- `/admin` Daftar booking per tanggal.
- `/admin/verify` Input/scan kode booking → hasil verifikasi dan nomor antrian.

## 10. Kriteria Penerimaan (Acceptance Criteria)

- [ ] Registrasi dan login berjalan; cookie session diset `HttpOnly`.
- [ ] Pasien dapat melihat daftar dokter dan filter berfungsi.
- [ ] Hanya slot tersedia dan belum lewat yang tampil.
- [ ] Booking dua orang pada slot sama: hanya satu yang berhasil, yang lain mendapat pesan jelas.
- [ ] QR tampil di detail booking dan hanya berisi kode booking.
- [ ] Admin dapat verifikasi kode dan nomor antrian benar (per dokter per hari).
- [ ] Pasien tidak bisa membuka booking pasien lain.
- [ ] Pasien biasa tidak bisa mengakses endpoint admin.
- [ ] Tampilan nyaman di layar HP dan desktop.

## 11. Pertanyaan Terbuka

- ~~Apakah satu RS saja atau banyak RS?~~ **Diputuskan: satu klinik saja** (konsep: pemilik usaha klinik dan apotek yang membuat websitenya sendiri). Tidak ada tabel `hospitals` dan tidak ada kolom nama RS/klinik pada data dokter. Dukungan banyak klinik/RS tidak termasuk scope saat ini.
- Batas waktu pembatalan (misal minimal 2 jam sebelum jam praktik)? Default MVP: bebas selama `confirmed`.
