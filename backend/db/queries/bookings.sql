-- name: GetSlot :one
SELECT * FROM doctor_slots WHERE id = $1;

-- name: CreateBooking :one
-- Jika slot sudah punya booking aktif, unique index uq_active_booking_per_slot gagal
-- dan handler menerjemahkannya menjadi 409.
INSERT INTO bookings (code, user_id, slot_id, complaint)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: CountActiveUserBookingsAtTime :one
-- Aturan 4: satu pasien tidak boleh punya dua booking aktif pada jam yang sama.
SELECT count(*) FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
WHERE b.user_id = $1 AND b.status <> 'cancelled' AND s.start_at = $2;

-- name: ListBookingsByUser :many
SELECT b.*, s.start_at, s.end_at, d.name AS doctor_name
FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
JOIN doctors d ON d.id = s.doctor_id
WHERE b.user_id = $1
ORDER BY s.start_at DESC;

-- name: GetBookingByUser :one
SELECT b.*, s.start_at, s.end_at, d.name AS doctor_name, sp.name AS specialty_name
FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
JOIN doctors d ON d.id = s.doctor_id
JOIN specialties sp ON sp.id = d.specialty_id
WHERE b.id = $1 AND b.user_id = $2;

-- name: CancelBooking :one
UPDATE bookings SET status = 'cancelled'
WHERE id = $1 AND user_id = $2 AND status = 'confirmed'
RETURNING *;

-- name: ListBookingsByDate :many
SELECT b.*, s.start_at, s.end_at, d.name AS doctor_name, u.full_name AS patient_name
FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
JOIN doctors d ON d.id = s.doctor_id
JOIN users u ON u.id = b.user_id
WHERE (s.start_at AT TIME ZONE 'Asia/Jakarta')::date = sqlc.arg(day)::date
ORDER BY s.start_at;

-- name: GetBookingByCode :one
SELECT b.*, s.start_at, s.end_at, d.id AS doctor_id, d.name AS doctor_name, u.full_name AS patient_name
FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
JOIN doctors d ON d.id = s.doctor_id
JOIN users u ON u.id = b.user_id
WHERE b.code = $1;

-- name: VerifyBooking :one
-- Hanya confirmed yang bisa diverifikasi (aturan 7).
UPDATE bookings
SET status = 'checked_in', checked_in_at = now(), verified_by = $2, queue_number = $3
WHERE id = $1 AND status = 'confirmed'
RETURNING *;

-- name: MaxQueueNumber :one
SELECT coalesce(max(queue_number), 0)::int FROM bookings b
JOIN doctor_slots s ON s.id = b.slot_id
WHERE s.doctor_id = sqlc.arg(doctor_id) AND b.status = 'checked_in'
  AND (s.start_at AT TIME ZONE 'Asia/Jakarta')::date = sqlc.arg(day)::date;
