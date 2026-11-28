# Rumah Sehat — Website Booking Dokter

Website booking jadwal dokter umum untuk klinik **Rumah Sehat**. Pasien memilih dokter, tanggal, dan jam praktik, mendapatkan **kode booking + QR**, lalu menunjukkannya di klinik. Admin memverifikasi kode tersebut dan sistem memberikan **nomor antrian** otomatis.

> Project pembelajaran: kode disusun sederhana dan eksplisit agar mudah dibaca dan diperbaiki sendiri. Dokumen perencanaan ada di [`planning/`](planning/).

## Fitur (Fase 1)

- **Pasien** — daftar, login, cari dokter, lihat jam tersedia, booking dengan keluhan singkat, lihat QR & kode, riwayat booking, batalkan booking.
- **Admin** — login, daftar booking per tanggal, verifikasi kode booking → nomor antrian per dokter per hari.
- **Keamanan** — session cookie `HttpOnly` (tanpa JWT), password `argon2id`, proteksi CSRF, rate limit login, anti double-booking di level database.

## Stack

| Lapisan | Teknologi |
|---------|-----------|
| **Frontend** | Next.js 15 (App Router), TypeScript, Tailwind CSS v4, `lucide-react`, `qrcode.react` |
| **Backend** | Go, router `chi`, `pgx/v5`, query dengan `sqlc`, hash password `argon2id` |
| **Database** | PostgreSQL (dibuat & dipantau manual lewat DBeaver) |
| **Auth** | Session-based + cookie (tanpa JWT) |

## Struktur Project

```
.
├── planning/                  # PRD, arsitektur, design system, aturan kerja, panduan DB
├── backend/                   # Golang
│   ├── cmd/api/               # entry point server
│   ├── cmd/genhash/           # alat bantu membuat hash argon2id
│   ├── db/
│   │   ├── migrations/        # skema SQL (up & down), dijalankan manual
│   │   ├── queries/           # query sqlc
│   │   └── seed/              # data dummy: spesialis, dokter, slot, admin
│   ├── internal/
│   │   ├── config/            # baca environment
│   │   ├── database/          # koneksi pgx pool
│   │   ├── handler/           # HTTP handler + router
│   │   ├── middleware/        # auth, csrf, rate limit, logging, headers
│   │   ├── model/             # model JSON & error seragam
│   │   ├── repository/db/     # hasil generate sqlc
│   │   └── service/           # logika bisnis
│   ├── sqlc.yaml
│   └── .env.example
└── frontend/                  # Next.js
    ├── src/app/               # route halaman
    ├── src/components/        # UI (button, field, toast, dialog, QR, navbar)
    ├── src/lib/               # api client, auth context, util tanggal
    └── src/types/             # tipe data dari backend
```

Alur backend: **handler → service → repository → database**. Handler tidak berisi SQL; semua query lewat `sqlc`.

## Prasyarat

- Go 1.22+
- Node.js 18+ dan npm
- PostgreSQL 14+
- [sqlc](https://docs.sqlc.dev/) (opsional, hanya kalau mengubah query): `go install github.com/sqlc-dev/sqlc/cmd/sqlc@latest`

## Setup Database (manual lewat DBeaver)

Database **tidak** dibuat otomatis oleh aplikasi. Panduan lengkap ada di [`planning/database.md`](planning/database.md).

1. Buat database:
   ```sql
   CREATE DATABASE booking_klinik WITH ENCODING 'UTF8';
   ```
2. Hubungkan editor ke **`booking_klinik`**, lalu jalankan **berurutan**:
   | Urutan | File |
   |--------|------|
   | 1 | `backend/db/migrations/00001_init_schema.up.sql` |
   | 2 | `backend/db/migrations/00002_login_attempts.up.sql` |
   | 3 | `backend/db/seed/001_specialties_doctors.sql` |
   | 4 | `backend/db/seed/002_doctor_slots.sql` |
   | 5 | `backend/db/seed/003_admin.sql` (akun admin development) |
3. Cek: `SELECT count(*) FROM doctor_slots;` → `504`.

> `*.down.sql` hanya untuk rollback. Jangan dijalankan kecuali ingin mengulang dari nol.

## Menjalankan Backend

```bash
cd backend
cp .env.example .env        # lalu isi DATABASE_URL (postgres://USER:PASSWORD@localhost:5432/booking_klinik?sslmode=disable)
go mod download
go run ./cmd/api
```

Server berjalan di `http://localhost:8080`. Cek: `GET /health` → `{"status":"ok"}`.

Jika mengubah file di `backend/db/queries/`, jalankan `sqlc generate` lalu build ulang.

## Menjalankan Frontend

```bash
cd frontend
npm install
npm run dev
```

Buka `http://localhost:3000`. Next.js meneruskan `/api/*` ke backend `:8080` (lihat `next.config.ts`), sehingga cookie session same-origin dan tidak perlu CORS.

## Akun Uji (development)

| Peran | Email | Password |
|-------|-------|----------|
| Admin | `admin@rumahsehat.local` | `admin12345` |

Pasien: daftar sendiri lewat halaman **Daftar**. Ganti kredensial admin sebelum deploy.

## API REST

Prefix `/api`, format JSON. Error seragam: `{ "error": { "code": "...", "message": "..." } }`.

| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| POST | `/api/auth/register` | publik (rate limit) | Daftar pasien |
| POST | `/api/auth/login` | publik (rate limit) | Login, set cookie `sid` |
| POST | `/api/auth/logout` | login | Hapus session |
| GET | `/api/auth/me` | login | Data user + `csrf_token` |
| GET | `/api/specialties` | publik | Daftar spesialis |
| GET | `/api/doctors?specialty=&q=&page=` | publik | Cari dokter |
| GET | `/api/doctors/{id}` | publik | Detail dokter |
| GET | `/api/doctors/{id}/slots?date=YYYY-MM-DD` | publik | Slot tersedia |
| POST | `/api/bookings` | pasien | Body: `slot_id`, `complaint` |
| GET | `/api/bookings` | pasien | Riwayat milik sendiri |
| GET | `/api/bookings/{id}` | pasien | Detail (hanya milik sendiri) |
| POST | `/api/bookings/{id}/cancel` | pasien | Batalkan jika `confirmed` |
| GET | `/api/admin/bookings?date=YYYY-MM-DD` | admin | Daftar booking per tanggal |
| POST | `/api/admin/bookings/verify` | admin | Body: `code` → `checked_in` + nomor antrian |

Request yang mengubah data (`POST`) wajib menyertakan header `X-CSRF-Token` (didapat dari response login atau `/api/auth/me`).

Kode status: `200/201` sukses, `400` input salah, `401` belum login, `403` tidak berhak, `404` tidak ditemukan, `409` konflik (slot terpakai / status tidak valid), `429` rate limit, `500` error server.

## Aturan Bisnis Utama

- Satu slot hanya untuk satu pasien (dijaga unique partial index `uq_active_booking_per_slot` + advisory lock → `409`).
- Slot yang sudah lewat tidak bisa dibooking.
- Satu pasien tidak boleh punya dua booking aktif pada jam yang sama.
- Nomor antrian per dokter per hari, dimulai dari 1.
- QR hanya berisi kode booking, bukan data pasien.

## Keamanan

- Session: token acak 32 byte, disimpan sebagai hash SHA-256, cookie `HttpOnly` + `SameSite=Lax`.
- Password: `argon2id` (m=19 MiB, t=2, p=1).
- CSRF: header `X-CSRF-Token` + pemeriksaan `Origin`.
- Rate limit: 5 percobaan gagal per menit per IP pada login/register.
- Validasi input di backend; error 500 tidak membocorkan detail internal.
- `.env` ada di `.gitignore`; tidak ada secret di repository.

## Environment Variables

Backend (`backend/.env`, lihat `.env.example`):

```
APP_ENV=development
PORT=8080
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/booking_klinik?sslmode=disable
FRONTEND_ORIGIN=http://localhost:3000
SESSION_TTL_HOURS=168
COOKIE_SECURE=false
```

Frontend (opsional, `frontend/.env.local`): `BACKEND_URL=http://localhost:8080`.

## Status & Rencana

- [x] Backend: auth, dokter, booking, admin (diuji end-to-end)
- [x] Frontend: semua halaman fase 1
- [ ] Unit test skenario double booking bersamaan
- [ ] Header keamanan tambahan (CSP) di Next.js
- [ ] Deploy & audit keamanan
- [ ] Fase 2 (pesan obat) — belum dimulai
