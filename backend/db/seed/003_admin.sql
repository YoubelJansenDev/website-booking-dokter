-- 003_admin.sql
-- Seed: satu akun admin untuk development.
-- Login: admin@rumahsehat.local / admin12345
--
-- Hash dibuat dengan argon2id (parameter sama dengan di backend). Jalankan di booking_klinik.
-- Jangan jalankan dua kali (email UNIQUE). Ganti password di produksi!

INSERT INTO users (email, password_hash, full_name, phone, role)
VALUES (
  'admin@rumahsehat.local',
  '$argon2id$v=19$m=19456,t=2,p=1$cnVtYWhzZWhhdC1hZG1pbi1zYWx0$mscXPTAOAkf0Z/zFvQ2s0W0gMzsG4v5IRE4Cs/ATu1U',
  'Admin Rumah Sehat',
  NULL,
  'admin'
);
