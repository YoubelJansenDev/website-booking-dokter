-- 00001_init_schema.down.sql
-- ROLLBACK. HANYA jalankan jika benar-benar ingin mengulang dari nol.
-- Semua data (users, sessions, doctors, slots, bookings) akan HILANG.

DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS doctor_slots;
DROP TABLE IF EXISTS doctors;
DROP TABLE IF EXISTS specialties;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;

DROP TYPE IF EXISTS booking_status;
DROP TYPE IF EXISTS user_role;

-- pgcrypto sengaja TIDAK di-drop: ekstensi bawaan, mungkin dipakai hal lain.
