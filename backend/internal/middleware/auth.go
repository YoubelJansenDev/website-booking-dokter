package middleware

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"net/http"
	"time"

	"github.com/rumahsehat/booking-api/internal/model"
	"github.com/rumahsehat/booking-api/internal/repository/db"
)

type ctxKey string

const (
	CtxUser    ctxKey = "user"
	CtxSession ctxKey = "session"
)

// SessionInfo adalah data yang ditempel ke context setelah auth berhasil.
type SessionInfo struct {
	UserID    string
	Email     string
	FullName  string
	Phone     *string
	Role      string
	CreatedAt time.Time
	CSRFToken string
	TokenHash string
}

// CurrentUser mengambil user dari context. Ok false jika belum login.
func CurrentUser(ctx context.Context) (SessionInfo, bool) {
	v, ok := ctx.Value(CtxUser).(SessionInfo)
	return v, ok
}

// hashToken mengubah token cookie mentah menjadi hash yang disimpan di DB.
func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

// HashToken dibuka untuk dipakai service saat membuat session.
func HashToken(token string) string { return hashToken(token) }

// Auth membaca cookie sid, hash, cari session di DB, dan menempelkan user ke context.
// Tidak menolak request; handler yang memutuskan apakah login wajib (RequireAuth).
func Auth(q *db.Queries) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			cookie, err := r.Cookie("sid")
			if err != nil || cookie.Value == "" {
				next.ServeHTTP(w, r)
				return
			}

			ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
			defer cancel()

			tokenHash := hashToken(cookie.Value)
			row, err := q.GetSessionByTokenHash(ctx, tokenHash)
			if err != nil {
				// Session tidak ditemukan/kedaluwarsa: bersihkan cookie, anggap tamu.
				http.SetCookie(w, &http.Cookie{Name: "sid", Value: "", Path: "/", MaxAge: -1, HttpOnly: true})
				next.ServeHTTP(w, r)
				return
			}

			info := SessionInfo{
				UserID:    row.UserID.String(),
				Email:     row.Email,
				FullName:  row.FullName,
				Phone:     row.Phone,
				Role:      string(row.Role),
				CreatedAt: row.UserCreatedAt.Time,
				CSRFToken: row.CsrfToken,
				TokenHash: tokenHash,
			}
			next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), CtxUser, info)))
		})
	}
}

// RequireAuth menolak request tanpa login (401).
func RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, ok := CurrentUser(r.Context()); !ok {
			writeErr(w, model.Unauthorized("Silakan login terlebih dahulu."))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// RequireAdmin menolak request tanpa login atau bukan admin (401/403).
func RequireAdmin(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		u, ok := CurrentUser(r.Context())
		if !ok {
			writeErr(w, model.Unauthorized("Silakan login terlebih dahulu."))
			return
		}
		if u.Role != "admin" {
			writeErr(w, model.Forbidden("Anda tidak memiliki akses admin."))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// CSRF memeriksa header X-CSRF-Token untuk request yang mengubah data.
// Token dibandingkan dengan csrf_token pada session. Perbandingan string biasa
// cukup karena token acak 32 byte dan tidak bisa ditebak lewat timing.
func CSRF(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			next.ServeHTTP(w, r)
			return
		}
		u, ok := CurrentUser(r.Context())
		if !ok {
			// Belum login: tidak ada session yang bisa di-CSRF. Biarkan handler menolak (401).
			next.ServeHTTP(w, r)
			return
		}
		if u.CSRFToken == "" || r.Header.Get("X-CSRF-Token") != u.CSRFToken {
			writeErr(w, model.Forbidden("Token CSRF tidak valid."))
			return
		}
		next.ServeHTTP(w, r)
	})
}

// Origin memeriksa header Origin untuk request yang mengubah data agar request
// dari domain lain ditolak (lapisan tambahan selain token CSRF).
func Origin(allowed string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			switch r.Method {
			case http.MethodGet, http.MethodHead, http.MethodOptions:
				next.ServeHTTP(w, r)
				return
			}
			origin := r.Header.Get("Origin")
			// Request same-origin dari browser selalu mengirim Origin pada POST.
			if origin != "" && origin != allowed {
				writeErr(w, model.Forbidden("Origin tidak diizinkan."))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RequireAuthCSRF: login wajib + CSRF untuk request yang mengubah data.
func RequireAuthCSRF(next http.Handler) http.Handler { return RequireAuth(CSRF(next)) }

// RequireAdminCSRF: admin wajib + CSRF untuk request yang mengubah data.
func RequireAdminCSRF(next http.Handler) http.Handler { return RequireAdmin(CSRF(next)) }
