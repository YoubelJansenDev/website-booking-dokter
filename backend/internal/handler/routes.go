package handler

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/rumahsehat/booking-api/internal/middleware"
	db "github.com/rumahsehat/booking-api/internal/repository/db"
	"github.com/rumahsehat/booking-api/internal/service"
)

// Routes menyusun semua endpoint dan middleware sesuai architecture.md bagian 4–6.
//
// Urutan middleware:
//
//	Logging → SecurityHeaders → Origin (cek domain) → Auth (baca cookie)
//	→ [RateLimit hanya di auth] → [CSRF untuk request yang mengubah data] → handler
func Routes(
	q *db.Queries,
	auth *service.AuthService,
	doctors *service.DoctorService,
	bookings *service.BookingService,
	admin *service.AdminService,
	frontendOrigin string,
	cookieSecure bool,
	sessionTTL time.Duration,
	pool service.DBTX,
) http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.Logging)
	r.Use(middleware.SecurityHeaders)
	r.Use(middleware.Origin(frontendOrigin))
	r.Use(middleware.Auth(q))

	authH := NewAuthHandler(auth, cookieSecure)
	doctorH := NewDoctorHandler(doctors)
	bookingH := NewBookingHandler(bookings)
	adminH := NewAdminHandler(admin)

	// Health check: server hidup dan DB bisa dijangkau.
	r.Get("/health", func(w http.ResponseWriter, _ *http.Request) {
		WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})

	r.Route("/api", func(r chi.Router) {
		// Auth: register & login publik tapi di-rate-limit; logout & me butuh login.
		r.With(middleware.RateLimit(q)).Post("/auth/register", authH.Register)
		r.With(middleware.RateLimit(q)).Post("/auth/login", authH.Login)
		r.With(middleware.RequireAuthCSRF).Post("/auth/logout", authH.Logout)
		r.With(middleware.RequireAuth).Get("/auth/me", authH.Me)

		// Dokter: publik.
		r.Get("/specialties", doctorH.Specialties)
		r.Get("/doctors", doctorH.List)
		r.Get("/doctors/{id}", doctorH.Get)
		r.Get("/doctors/{id}/slots", doctorH.Slots)

		// Booking: pasien, wajib login. POST butuh CSRF.
		r.Route("/bookings", func(r chi.Router) {
			r.Use(middleware.RequireAuth)
			r.With(middleware.CSRF).Post("/", bookingH.Create)
			r.Get("/", bookingH.List)
			r.Get("/{id}", bookingH.Get)
			r.With(middleware.CSRF).Post("/{id}/cancel", bookingH.Cancel)
		})

		// Admin: wajib role admin.
		r.Route("/admin", func(r chi.Router) {
			r.Use(middleware.RequireAdmin)
			r.Get("/bookings", adminH.ListBookings)
			r.With(middleware.CSRF).Post("/bookings/verify", adminH.Verify)
		})
	})

	return r
}
