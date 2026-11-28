# Database — Panduan Manual untuk Pemilik Project

> Dokumen ini untuk **Anda** yang menjalankan SQL sendiri lewat DBeaver.
> AI agent **tidak** menjalankan apa pun ke database. Urutan priority aturan tetap: `agent.md` > `PRD.md` > `architecture.md` > `design_system.md`.

## 1. Cara Connect DBeaver ke PostgreSQL

1. Buka DBeaver → menu **Database → New Database Connection** (atau ikon steker + `Ctrl+Shift+N`).
2. Pilih **PostgreSQL** → Next.
3. Isi:
   | Field | Nilai |
   |-------|-------|
   | Host | `localhost` |
   | Port | `5432` |
   | Database | `postgres` (default bawaan) |
   | Username | `postgres` |
   | Password | *(password postgres Anda)* |
   | Save password | centang jika ingin tersimpan di DBeaver |
4. Klik **Test Connection**. Jika diminta download driver JDBC, klik **Download**.
5. Finish.

> Jika gagal: pastikan service PostgreSQL berjalan (Windows: `services.msc` → cari `postgresql` → Status Running), dan port 5432 tidak diblokir firewall.

## 2. Buat Database (sekali saja)

Klik kanan koneksi → **SQL Editor → New SQL script**, lalu jalankan ( `Ctrl+Enter` ):

```sql
CREATE DATABASE booking_klinik
  WITH ENCODING 'UTF8';
```

Setelah itu **refresh** (F5) koneksi di panel kiri → buka database `booking_klinik`. Semua SQL berikutnya dijalankan **di dalam** `booking_klinik`, bukan `postgres`.

> Cara memastikan database aktif yang benar: di DBeaver, klik kanan database `booking_klinik` → **Set as default object container**, atau buka SQL editor dari database tersebut (klik kanan → SQL Editor).

## 3. Urutan Eksekusi

> **Status: sudah dijalankan oleh pemilik project.** Tidak perlu execute ulang.

Jalankan berurutan. Jangan lompat.

| Urutan | File | Isi |
|--------|------|-----|
| 1 | `backend/db/migrations/00001_init_schema.up.sql` | Ekstensi, enum, tabel, index |
| 2 | `backend/db/seed/001_specialties_doctors.sql` | Data spesialis & dokter |
| 3 | `backend/db/seed/002_doctor_slots.sql` | Slot praktik 7 hari ke depan |

File di atas dibuat pada **sesi 2** (setelah Anda ACC). Untuk sekarang, bagian 4–5 di bawah adalah ringkasan isinya agar Anda bisa membaca dulu.

## 4. Ringkasan Skema (sama dengan architecture.md)

```
users ──1:N── sessions
users ──1:N── bookings ──N:1── doctor_slots ──N:1── doctors ──N:1── specialties
```

| Tabel | Fungsi |
|-------|--------|
| `users` | Pasien & admin. Kolom `role` membedakan. Password hanya disimpan sebagai hash. |
| `sessions` | Session login. Yang disimpan **hash sha256** dari token cookie, bukan token asli. |
| `specialties` | Daftar spesialis (misal: Umum, Gigi, Anak). |
| `doctors` | Profil dokter. Dikelola lewat seed SQL, tidak ada panel dokter. |
| `doctor_slots` | Jam praktik per dokter. `UNIQUE(doctor_id, start_at)` mencegah slot ganda. |
| `bookings` | Booking pasien. `code` unik (contoh `BK-7F3K9Q`) untuk QR & verifikasi admin. |

**Aturan penting yang dijaga database:**

- `uq_active_booking_per_slot` — unique partial index di `bookings(slot_id) WHERE status <> 'cancelled'`.
  Artinya satu slot hanya boleh punya **satu booking aktif**. Jika dua orang klik "booking" bersamaan, sisanya gagal di level database → backend mengubahnya jadi `409 Conflict`.
- `CHECK (end_at > start_at)` — slot tidak boleh berakhir sebelum mulai.
- Semua waktu disimpan **UTC** (`TIMESTAMPTZ`), ditampilkan di frontend sebagai `Asia/Jakarta`.

## 5. Ringkasan Seed

- **Spesialis:** hanya 1, yaitu `Umum` (Rumah Sehat hanya dokter umum).
- **Dokter:** 6 dokter umum (bisa Anda ganti nama sesuai keinginan).
- **Slot:** setiap dokter praktik 09.00–12.00 & 13.00–16.00 WIB, slot 30 menit, untuk **7 hari ke depan** dihitung dari hari SQL dijalankan (pakai `generate_series`, jadi tidak perlu edit tanggal manual).

## 6. Query Pengecekan (jalankan setelah seed)

```sql
-- Harus return 1 (hanya Umum)
SELECT COUNT(*) FROM specialties;

-- Harus return 6
SELECT COUNT(*) FROM doctors;

-- Harus return 6 dokter × 7 hari × 12 slot = 504
SELECT COUNT(*) FROM doctor_slots;

-- Lihat slot 1 dokter untuk hari ini (waktu lokal Jakarta)
SELECT d.name, s.start_at AT TIME ZONE 'Asia/Jakarta' AS mulai_wib, s.end_at AT TIME ZONE 'Asia/Jakarta' AS selesai_wib
FROM doctor_slots s
JOIN doctors d ON d.id = s.doctor_id
ORDER BY s.start_at
LIMIT 12;
```

## 7. cara rollback (hanya jika memang perlu)

File `00001_init_schema.down.sql` berisi perintah untuk menghapus semua yang dibuat di `up`. **Jangan jalankan** kecuali Anda memang ingin mengulang dari nol. Setelah `down`, semua data (users, bookings) ikut hilang.

## 8. Kredensial

Kredensial postgres Anda hanya ditulis di `backend/.env` (yang di-gitignore) dan di DBeaver. **Tidak ada** di file markdown ini, tidak di `.env.example`, tidak di kode.
