package service

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/base64"
	"fmt"
	"net/mail"
	"regexp"
	"strings"
	"time"
	"unicode"

	"github.com/jackc/pgx/v5/pgtype"
	"golang.org/x/crypto/argon2"

	"github.com/rumahsehat/booking-api/internal/middleware"
	"github.com/rumahsehat/booking-api/internal/model"
	database "github.com/rumahsehat/booking-api/internal/repository/db"
)

// Argon2id parameter (OWASP recommended minimum: m=19MiB, t=2, p=1).
const (
	argonMemory  = 19 * 1024 // KiB
	argonTime    = 2
	argonThreads = 1
	argonKeyLen  = 32
	argonSaltLen = 16
)

// hashPassword menghasilkan string PHC: $argon2id$v=19$m=...,t=...,p=...$salt$hash
func hashPassword(password string) (string, error) {
	salt := make([]byte, argonSaltLen)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	key := argon2.IDKey([]byte(password), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	return fmt.Sprintf("$argon2id$v=%d$m=%d,t=%d,p=%d$%s$%s",
		argon2.Version, argonMemory, argonTime, argonThreads,
		base64.RawStdEncoding.EncodeToString(salt),
		base64.RawStdEncoding.EncodeToString(key),
	), nil
}

// verifyPassword membandingkan password dengan hash PHC. Return false jika format salah.
func verifyPassword(password, encoded string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 6 || parts[1] != "argon2id" {
		return false
	}
	var mem, t uint32
	var p uint8
	if _, err := fmt.Sscanf(parts[3], "m=%d,t=%d,p=%d", &mem, &t, &p); err != nil {
		return false
	}
	salt, err := base64.RawStdEncoding.DecodeString(parts[4])
	if err != nil {
		return false
	}
	want, err := base64.RawStdEncoding.DecodeString(parts[5])
	if err != nil {
		return false
	}
	got := argon2.IDKey([]byte(password), salt, t, mem, p, uint32(len(want)))
	return subtle.ConstantTimeCompare(got, want) == 1
}

func randomToken(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

// AuthService menangani register, login, logout, dan data user saat ini.
type AuthService struct {
	db  *database.Queries
	ttl time.Duration
}

func NewAuthService(db *database.Queries, ttl time.Duration) *AuthService {
	return &AuthService{db: db, ttl: ttl}
}

type RegisterInput struct {
	Email    string
	FullName string
	Phone    string
	Password string
}

type LoginInput struct {
	Email    string
	Password string
	IP       string
}

// SessionResult adalah hasil login/register: user, token mentah untuk cookie, csrf.
type SessionResult struct {
	User      model.User
	Token     string // token mentah, hanya untuk cookie — jangan pernah di-log
	CSRFToken string
	ExpiresAt time.Time
}

// Register membuat user pasien baru lalu langsung membuat session (auto-login).
func (s *AuthService) Register(ctx context.Context, in RegisterInput) (*SessionResult, error) {
	email, err := normalizeEmail(in.Email)
	if err != nil {
		return nil, err
	}
	if err := validatePassword(in.Password); err != nil {
		return nil, err
	}
	name := strings.TrimSpace(in.FullName)
	if len(name) < 2 || len(name) > 100 {
		return nil, model.Validation("Nama harus 2-100 karakter.")
	}
	var phone *string
	if p := strings.TrimSpace(in.Phone); p != "" {
		if !phoneRe.MatchString(p) {
			return nil, model.Validation("Nomor telepon tidak valid.")
		}
		phone = &p
	}

	hash, err := hashPassword(in.Password)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memproses password.")
	}

	row, err := s.db.CreateUser(ctx, database.CreateUserParams{
		Email:        email,
		PasswordHash: hash,
		FullName:     name,
		Phone:        phone,
	})
	if err != nil {
		if model.IsUniqueViolation(err) {
			return nil, model.Conflict(model.CodeConflict, "Email sudah terdaftar.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat akun.")
	}

	return s.createSession(ctx, row, "")
}

// Login memverifikasi kredensial dan membuat session baru.
// Setiap percobaan dicatat (gagal/sukses) untuk rate limit.
func (s *AuthService) Login(ctx context.Context, in LoginInput) (*SessionResult, error) {
	email, err := normalizeEmail(in.Email)
	if err != nil {
		// Email malformed dihitung sebagai gagal, tapi pesan tetap generik.
		s.recordAttempt(ctx, in.IP, in.Email, false)
		return nil, model.Unauthorized("Email atau password salah.")
	}

	row, err := s.db.GetUserByEmail(ctx, email)
	if err != nil || !verifyPassword(in.Password, row.PasswordHash) {
		s.recordAttempt(ctx, in.IP, email, false)
		// Pesan generik: jangan bocorkan apakah email terdaftar.
		return nil, model.Unauthorized("Email atau password salah.")
	}

	res, err := s.createSession(ctx, row, in.IP)
	if err != nil {
		return nil, err
	}
	s.recordAttempt(ctx, in.IP, email, true)
	return res, nil
}

// recordAttempt menyimpan hasil percobaan login. Error diabaikan agar tidak mengganggu login.
func (s *AuthService) recordAttempt(ctx context.Context, ip, email string, success bool) {
	if ctxErr := ctx.Err(); ctxErr != nil {
		return
	}
	_ = s.db.RecordLoginAttempt(ctx, database.RecordLoginAttemptParams{
		IpAddress: ip,
		Email:     strings.ToLower(strings.TrimSpace(email)),
		Success:   success,
	})
}

// Logout menghapus session di DB berdasarkan hash token.
func (s *AuthService) Logout(ctx context.Context, tokenHash string) error {
	return s.db.DeleteSession(ctx, tokenHash)
}

func (s *AuthService) createSession(ctx context.Context, u database.User, ip string) (*SessionResult, error) {
	token, err := randomToken(32)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat session.")
	}
	csrf, err := randomToken(32)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat session.")
	}
	expires := time.Now().Add(s.ttl)

	_, err = s.db.CreateSession(ctx, database.CreateSessionParams{
		UserID:    u.ID,
		TokenHash: middleware.HashToken(token),
		CsrfToken: csrf,
		IpAddress: &ip,
		ExpiresAt: pgtype.Timestamptz{Time: expires, Valid: true},
	})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat session.")
	}

	return &SessionResult{
		User:      toUser(u),
		Token:     token,
		CSRFToken: csrf,
		ExpiresAt: expires,
	}, nil
}

// --- validasi ---

var phoneRe = regexp.MustCompile(`^\+?[0-9]{8,15}$`)

func normalizeEmail(raw string) (string, error) {
	e := strings.ToLower(strings.TrimSpace(raw))
	if e == "" {
		return "", model.Validation("Email wajib diisi.")
	}
	if _, err := mail.ParseAddress(e); err != nil {
		return "", model.Validation("Format email tidak valid.")
	}
	return e, nil
}

// validatePassword: minimal 8 karakter dan mengandung huruf serta angka.
func validatePassword(p string) error {
	if len(p) < 8 {
		return model.Validation("Password minimal 8 karakter.")
	}
	var hasLetter, hasDigit bool
	for _, r := range p {
		switch {
		case unicode.IsLetter(r):
			hasLetter = true
		case unicode.IsDigit(r):
			hasDigit = true
		}
	}
	if !hasLetter || !hasDigit {
		return model.Validation("Password harus mengandung huruf dan angka.")
	}
	return nil
}

func toUser(u database.User) model.User {
	return model.User{
		ID:        u.ID.String(),
		Email:     u.Email,
		FullName:  u.FullName,
		Phone:     u.Phone,
		Role:      string(u.Role),
		CreatedAt: u.CreatedAt.Time,
	}
}
