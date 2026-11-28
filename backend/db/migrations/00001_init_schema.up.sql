-- 00001_init_schema.up.sql
-- Migrasi awal: ekstensi, enum, semua tabel, dan index.
-- Jalankan di database booking_klinik lewat DBeaver (Ctrl+Enter per statement atau Alt+X untuk semua).

-- Ekstensi bawaan PostgreSQL untuk gen_random_uuid().
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Enum didefinisikan sebelum tabel yang memakainya.
CREATE TYPE user_role AS ENUM ('patient', 'admin');
CREATE TYPE booking_status AS ENUM ('confirmed', 'checked_in', 'cancelled');

-- Pasien dan admin disimpan di tabel yang sama, dibedakan oleh kolom role.
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name     TEXT NOT NULL,
  phone         TEXT,
  role          user_role NOT NULL DEFAULT 'patient',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Session login. token_hash = sha256 dari token mentah yang ada di cookie.
CREATE TABLE sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  csrf_token  TEXT NOT NULL,
  user_agent  TEXT,
  ip_address  TEXT,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

-- Untuk "Rumah Sehat" hanya ada 1 baris: Umum. Tabel tetap dipakai agar
-- skema tidak berubah jika nanti ditambah spesialis lain.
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

-- Slot praktik. UNIQUE(doctor_id, start_at) mencegah slot ganda untuk dokter yang sama.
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

-- Inti anti double-booking: satu slot hanya boleh punya SATU booking aktif.
-- Booking yang cancelled tidak dihitung, jadi slot bisa dipakai orang lain.
CREATE UNIQUE INDEX uq_active_booking_per_slot
  ON bookings(slot_id) WHERE status <> 'cancelled';

CREATE INDEX idx_bookings_user ON bookings(user_id);
