-- 002_doctor_slots.sql
-- Seed: slot praktik 30 menit untuk SEMUA dokter, 7 hari ke depan
-- (hari ini sampai 6 hari berikutnya), dihitung dari tanggal SQL ini dijalankan.
-- Jam praktik: 09.00-12.00 dan 13.00-16.00 WIB.
--
-- Catatan waktu: slot dibuat sebagai waktu Jakarta lalu disimpan UTC (TIMESTAMPTZ).
-- Slot yang sudah lewat saat seed dijalankan tetap masuk; backend yang menyembunyikannya.
-- Jalankan SETELAH 001_specialties_doctors.sql. Jangan jalankan dua kali (akan error UNIQUE).

WITH days AS (
  SELECT generate_series(0, 6) AS day_offset
),
jam AS (
  SELECT unnest(ARRAY[
    '09:00','09:30','10:00','10:30','11:00','11:30',
    '13:00','13:30','14:00','14:30','15:00','15:30'
  ]::time[]) AS mulai
),
slot_waktu AS (
  SELECT ((CURRENT_DATE + d.day_offset)::timestamp + j.mulai) AT TIME ZONE 'Asia/Jakarta' AS start_at
  FROM days d
  CROSS JOIN jam j
)
INSERT INTO doctor_slots (doctor_id, start_at, end_at)
SELECT d.id, s.start_at, s.start_at + interval '30 minutes'
FROM doctors d
CROSS JOIN slot_waktu s;
