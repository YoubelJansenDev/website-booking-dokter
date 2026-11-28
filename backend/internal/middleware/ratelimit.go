package middleware

import (
	"context"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/rumahsehat/booking-api/internal/model"
	db "github.com/rumahsehat/booking-api/internal/repository/db"
)

// maxFailedAttemptsPerMinute: 5 percobaan GAGAL per menit per IP (sesuai architecture.md).
// Percobaan sukses tidak dihitung agar user yang login benar tidak terkunci.
const maxFailedAttemptsPerMinute = 5

// ClientIP mengambil IP klien; dibuka untuk dipakai service saat mencatat percobaan login.
func ClientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		// Format: "client, proxy1, proxy2". Ambil yang paling kiri.
		first, _, _ := strings.Cut(xff, ",")
		if ip := net.ParseIP(strings.TrimSpace(first)); ip != nil {
			return ip.String()
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// RateLimit menolak login/register dari IP yang sudah 5x gagal dalam 1 menit.
// Pencatatan percobaan dilakukan oleh AuthService (yang tahu hasilnya), bukan di sini.
func RateLimit(q *db.Queries) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			ctx, cancel := context.WithTimeout(r.Context(), 3*time.Second)
			defer cancel()

			count, err := q.CountRecentFailedAttempts(ctx, ClientIP(r))
			if err == nil && count >= maxFailedAttemptsPerMinute {
				writeErr(w, model.RateLimited("Terlalu banyak percobaan. Coba lagi dalam 1 menit."))
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}
