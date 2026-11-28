-- 001_specialties_doctors.sql
-- Seed: 1 spesialis (Rumah Sehat hanya dokter umum) + 6 dokter umum.
-- Jalankan SETELAH 00001_init_schema.up.sql.

INSERT INTO specialties (name) VALUES ('Umum');

-- id spesialis dibaca lewat subquery agar tidak bergantung pada angka hardcode.
INSERT INTO doctors (name, specialty_id, bio, photo_url, is_active)
SELECT v.name, s.id, v.bio, NULL, true
FROM specialties s
CROSS JOIN (VALUES
  ('dr. Andi Prasetyo',    'Dokter umum dengan pengalaman 12 tahun. Menangani konsultasi harian, penyakit ringan, dan pemeriksaan tekanan darah.'),
  ('dr. Sari Wulandari',   'Dokter umum dengan minat pada kesehatan keluarga. Nyaman menjelaskan kondisi pasien dengan bahasa sederhana.'),
  ('dr. Budi Santoso',     'Dokter umum 10 tahun. Fokus pada penanganan flu, demam, alergi ringan, dan luka ringan.'),
  ('dr. Maya Kusuma',      'Dokter umum dengan pengalaman di klinik komunitas. Melayani pemeriksaan dasar dan konsultasi gaya hidup sehat.'),
  ('dr. Rizky Hakim',      'Dokter umum 8 tahun. Menangani penyakit infeksi ringan hingga sedang dan konsultasi vitamin.'),
  ('dr. Lestari Dewi',     'Dokter umum. Berpengalaman menangani pasien lanjut usia dan pemeriksaan rutin.')
) AS v(name, bio);
