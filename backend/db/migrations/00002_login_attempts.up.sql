-- 00002_login_attempts.up.sql
-- Tabel untuk rate limit login/register berbasis database (tanpa Redis).
-- Baris lama dibersihkan otomatis oleh backend; tidak menyimpan password.

CREATE TABLE login_attempts (
  id           BIGSERIAL PRIMARY KEY,
  ip_address   TEXT NOT NULL,
  email        TEXT NOT NULL,
  success      BOOLEAN NOT NULL DEFAULT false,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_login_attempts_ip_time ON login_attempts(ip_address, attempted_at);
CREATE INDEX idx_login_attempts_email_time ON login_attempts(email, attempted_at);
