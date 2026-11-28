-- name: ListSpecialties :many
SELECT * FROM specialties ORDER BY name;

-- name: ListDoctors :many
SELECT d.*, s.name AS specialty_name
FROM doctors d
JOIN specialties s ON s.id = d.specialty_id
WHERE d.is_active = true
  AND (sqlc.narg('specialty_id')::int IS NULL OR d.specialty_id = sqlc.narg('specialty_id'))
  AND (sqlc.narg('q')::text IS NULL OR d.name ILIKE '%' || sqlc.narg('q') || '%')
ORDER BY d.name
LIMIT $1 OFFSET $2;

-- name: CountDoctors :one
SELECT count(*) FROM doctors d
WHERE d.is_active = true
  AND (sqlc.narg('specialty_id')::int IS NULL OR d.specialty_id = sqlc.narg('specialty_id'))
  AND (sqlc.narg('q')::text IS NULL OR d.name ILIKE '%' || sqlc.narg('q') || '%');

-- name: GetDoctor :one
SELECT d.*, s.name AS specialty_name
FROM doctors d
JOIN specialties s ON s.id = d.specialty_id
WHERE d.id = $1 AND d.is_active = true;

-- name: ListAvailableSlots :many
-- Slot yang belum lewat dan belum punya booking aktif untuk dokter pada tanggal (Jakarta).
SELECT s.*
FROM doctor_slots s
WHERE s.doctor_id = sqlc.arg(doctor_id)
  AND s.start_at > now()
  AND (s.start_at AT TIME ZONE 'Asia/Jakarta')::date = sqlc.arg(day)::date
  AND NOT EXISTS (
    SELECT 1 FROM bookings b WHERE b.slot_id = s.id AND b.status <> 'cancelled'
  )
ORDER BY s.start_at;
