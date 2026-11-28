-- name: GetUserByEmail :one
SELECT * FROM users WHERE email = $1;

-- name: GetUserByID :one
SELECT * FROM users WHERE id = $1;

-- name: CreateUser :one
INSERT INTO users (email, password_hash, full_name, phone, role)
VALUES ($1, $2, $3, $4, 'patient')
RETURNING *;

-- name: CountRecentFailedAttempts :one
-- Rate limit: hitung percobaan GAGAL dari IP yang sama dalam 1 menit terakhir.
-- Percobaan sukses tidak dihitung agar user yang login benar tidak terkunci.
SELECT count(*) FROM login_attempts
WHERE ip_address = $1 AND success = false AND attempted_at > now() - interval '1 minute';

-- name: RecordLoginAttempt :exec
INSERT INTO login_attempts (ip_address, email, success) VALUES ($1, $2, $3);

-- name: DeleteOldLoginAttempts :execrows
DELETE FROM login_attempts WHERE attempted_at < now() - interval '1 hour';
