# Architecture — Booking Dokter

> Aturan teknis dan keamanan. Agent wajib mengikuti dokumen ini. Jika ada keputusan teknis baru, tanyakan dulu ke pemilik project.

## 1. Stack

| Lapisan | Teknologi |
|---------|-----------|
| Frontend | Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Golang, router `chi`, driver `pgx`, query dengan `sqlc` |
| API | REST (JSON) |
| Database | PostgreSQL (dibuat **manual** oleh pemilik project, dipantau lewat DBeaver) |
| Auth | Session-based + cookie (tanpa JWT) |
| Migrasi | `goose` atau `golang-migrate` (file SQL) |
| Hash password | `argon2id` (atau `bcrypt` cost ≥ 12) |
| QR | `qrcode.react` di frontend |

Tidak dipakai di fase ini: GraphQL, JWT, ORM berat, Redis, message queue.

## 2. Struktur Repository

```
project-root/
├── planning/
│   ├── PRD.md
│   ├── design_system.md
│   ├── architecture.md
│   └── agent.md
├── frontend/                 # Next.js
│   ├── src/
│   │   ├── app/              # route (App Router)
│   │   ├── components/       # komponen UI
│   │   ├── lib/              # api client, util
│   │   └── types/
│   ├── .env.local.example
│   └── next.config.ts
└── backend/                  # Golang
    ├── cmd/api/main.go       # entry point
    ├── internal/
    │   ├── config/           # baca env
    │   ├── database/         # koneksi pgx
    │   ├── handler/          # HTTP handler (tipis)
    │   ├── middleware/       # auth, csrf, ratelimit, logging
    │   ├── service/          # logika bisnis
    │   ├── repository/       # akses DB (hasil sqlc)
    │   └── model/
    ├── db/
    │   ├── migrations/       # file SQL berurutan
    │   ├── queries/          # file query sqlc
    │   └── seed/             # data dummy dokter
    ├── sqlc.yaml
    └── .env.example
```

Alur lapisan backend: **handler → service → repository → database**. Handler tidak boleh berisi query SQL. Service tidak tahu soal HTTP.

## 3. Skema Database

Database dan tabel dibuat manual lewat file migrasi yang **dijalankan pemilik project**, bukan agent.

```sql
-- ekstensi untuk uuid
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('patient', 'admin');
CREATE TYPE booking_status AS ENUM ('confirmed', 'checked_in', 'cancelled');

CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  phone         TEXT,
  role          user_role NOT NULL DEFAULT 'patient',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,      -- sha256 dari token di cookie
  csrf_token  TEXT NOT NULL,
  user_agent  TEXT,
  ip_address  TEXT,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE specialties (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE doctors (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL,
  specialty_id INT NOT NULL REFERENCES specialties(id),
  bio          TEXT,
  photo_url    TEXT,
  is_active    BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE doctor_slots (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  start_at  TIMESTAMPTZ NOT NULL,
  end_at    TIMESTAMPTZ NOT NULL,
  UNIQUE (doctor_id, start_at),
  CHECK (end_at > start_at)
);

CREATE TABLE bookings (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code           TEXT NOT NULL UNIQUE,            -- contoh: BK-7F3K9Q
  user_id        UUID NOT NULL REFERENCES users(id),
  slot_id        UUID NOT NULL REFERENCES doctor_slots(id),
  status         booking_status NOT NULL DEFAULT 'confirmed',
  complaint      TEXT,
  queue_number   INT,
  checked_in_at  TIMESTAMPTZ,
  verified_by    UUID REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Mencegah double booking: satu slot hanya boleh punya satu booking aktif
CREATE UNIQUE INDEX uq_active_booking_per_slot
  ON bookings(slot_id) WHERE status <> 'cancelled';

CREATE INDEX idx_bookings_user ON bookings(user_id);
```

Catatan:
- Aturan "satu slot = satu booking aktif" **dijaga oleh database** (unique partial index), bukan hanya oleh kode. Jika insert gagal karena constraint, backend mengembalikan `409 Conflict`.
- Nomor antrian dibuat dalam satu transaksi saat verifikasi: hitung `max(queue_number)` booking `checked_in` untuk dokter dan tanggal yang sama, tambah 1. Gunakan `pg_advisory_xact_lock` atau `SELECT ... FOR UPDATE` agar tidak ada nomor ganda.
- Semua waktu disimpan UTC (`TIMESTAMPTZ`), ditampilkan sesuai zona waktu `Asia/Jakarta`.

## 4. API REST

Prefix `/api`. Request dan response JSON. Format error seragam:

```json
{ "error": { "code": "SLOT_TAKEN", "message": "Slot sudah dipesan orang lain." } }
```

### Auth
| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| POST | `/api/auth/register` | publik | Daftar pasien |
| POST | `/api/auth/login` | publik | Login, set cookie session |
| POST | `/api/auth/logout` | login | Hapus session |
| GET | `/api/auth/me` | login | Data user + `csrf_token` |

### Dokter
| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| GET | `/api/specialties` | publik | Daftar spesialis |
| GET | `/api/doctors?specialty=&q=&page=` | publik | Cari dokter |
| GET | `/api/doctors/{id}` | publik | Detail dokter |
| GET | `/api/doctors/{id}/slots?date=YYYY-MM-DD` | publik | Slot tersedia (belum dibooking, belum lewat) |

### Booking (pasien)
| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| POST | `/api/bookings` | pasien | Body: `slot_id`, `complaint` |
| GET | `/api/bookings` | pasien | Riwayat booking milik sendiri |
| GET | `/api/bookings/{id}` | pasien | Detail (hanya milik sendiri) |
| POST | `/api/bookings/{id}/cancel` | pasien | Batalkan jika `confirmed` |

### Admin
| Method | Path | Akses | Keterangan |
|--------|------|-------|------------|
| GET | `/api/admin/bookings?date=YYYY-MM-DD` | admin | Daftar booking per tanggal |
| POST | `/api/admin/bookings/verify` | admin | Body: `code` → set `checked_in` + `queue_number` |

Kode HTTP: `200/201` sukses, `400` input salah, `401` belum login, `403` tidak berhak, `404` tidak ditemukan, `409` konflik (slot terpakai / status tidak valid), `429` terlalu banyak percobaan, `500` error server (pesan generik).

## 5. Autentikasi: Session + Cookie

Alur login:
1. Backend memverifikasi email dan password (hash `argon2id`).
2. Backend membuat token acak 32 byte (`crypto/rand`), menyimpan **hash sha256**-nya di tabel `sessions`, serta `csrf_token` acak.
3. Token asli dikirim ke browser lewat cookie.
4. Setiap request: middleware membaca cookie, hash token, cari di database, cek `expires_at`.
5. Logout: baris session dihapus. Ganti password / logout semua perangkat: hapus semua session user.

Atribut cookie `sid`:

| Atribut | Nilai |
|---------|-------|
| `HttpOnly` | true (tidak bisa dibaca JavaScript) |
| `Secure` | true di produksi (boleh false hanya di localhost) |
| `SameSite` | `Lax` |
| `Path` | `/` |
| `Max-Age` | 7 hari (sliding: diperpanjang saat dipakai, maksimal 30 hari) |

Aturan:
- Buat **session baru** saat login (cegah session fixation).
- Jangan pernah menyimpan token mentah di database atau log.
- Bersihkan session kedaluwarsa secara berkala (goroutine atau query terjadwal sederhana).

## 6. Proteksi CSRF

Karena memakai cookie, request yang mengubah data (`POST/PUT/PATCH/DELETE`) wajib:
- Mengirim header `X-CSRF-Token` yang sama dengan `csrf_token` pada session (didapat dari `/api/auth/me` atau response login).
- Backend juga memeriksa header `Origin` sesuai domain frontend yang diizinkan.

## 7. Komunikasi Frontend ↔ Backend

- Di development, frontend (`:3000`) memakai **rewrites Next.js** untuk meneruskan `/api/*` ke backend (`:8080`). Dengan begitu browser melihat satu origin sehingga cookie sederhana dan CORS tidak perlu dilonggarkan.
- Jika tetap memakai domain terpisah: CORS hanya mengizinkan origin frontend yang eksplisit, `Access-Control-Allow-Credentials: true`, dan **tidak boleh** `*`.
- Frontend memanggil API dengan `credentials: "include"` (atau same-origin lewat rewrites).
- Halaman yang butuh login diproteksi di frontend (middleware/redirect) **dan** di backend. Backend tetap sumber kebenaran.

## 8. Checklist Keamanan

**Wajib**
- [ ] Semua query memakai parameter (sqlc/pgx). **Dilarang** menyusun SQL dengan string concatenation.
- [ ] Validasi input di backend (panjang, format email, nilai enum, UUID valid). Jangan percaya validasi frontend.
- [ ] Otorisasi per resource: pasien hanya boleh mengakses booking miliknya (cek `user_id`), endpoint admin dicek `role = admin`.
- [ ] Rate limit pada `/api/auth/login` dan `/api/auth/register` (contoh: 5 percobaan/menit/IP + email).
- [ ] Pesan login gagal generik ("Email atau password salah"), tidak membocorkan apakah email terdaftar.
- [ ] Password minimal 8 karakter, disimpan hanya sebagai hash.
- [ ] Header keamanan: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, dan CSP dasar di Next.js.
- [ ] Batasi ukuran body request (contoh 1 MB).
- [ ] Tidak ada secret di repository. `.env` masuk `.gitignore`; sediakan `.env.example`.
- [ ] Log tidak berisi password, token, atau data sensitif lengkap.
- [ ] Error 500 tidak menampilkan detail internal ke klien.
- [ ] QR hanya berisi kode booking. Data pasien tidak boleh ada di QR.

**Catatan privasi:** data kesehatan sensitif. Simpan seminimal mungkin (keluhan singkat saja) dan jangan tampilkan data pasien lain.

## 9. Environment Variables

`backend/.env.example`
```
APP_ENV=development
PORT=8080
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/NAMA_DB?sslmode=disable
FRONTEND_ORIGIN=http://localhost:3000
SESSION_TTL_HOURS=168
COOKIE_SECURE=false
```

`frontend/.env.local.example`
```
BACKEND_URL=http://localhost:8080
```

Nilai asli hanya ada di file `.env` lokal pemilik project.

## 10. Pengujian

- Backend: unit test untuk service (aturan booking, nomor antrian) dan test untuk skenario double booking (dua request bersamaan, hanya satu sukses).
- Frontend: uji manual alur utama sesuai kriteria penerimaan di PRD. Tes otomatis opsional di fase berikutnya.
- Uji API dengan Bruno/Postman sebelum disambungkan ke frontend.

## 11. Urutan Pengerjaan yang Disarankan

1. Setup repo, struktur folder, dan koneksi database.
2. Migrasi skema + seed dokter/slot (dijalankan manual).
3. Auth: register, login, logout, me + CSRF + rate limit.
4. API dokter dan slot.
5. API booking (termasuk proteksi double booking) + pembatalan.
6. API admin: daftar booking dan verifikasi.
7. Frontend: layout, design token, halaman publik.
8. Frontend: auth, booking flow, QR, riwayat.
9. Frontend: halaman admin.
10. Review keamanan dan perbaikan akhir.
