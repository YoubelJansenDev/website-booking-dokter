package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/rumahsehat/booking-api/internal/config"
	"github.com/rumahsehat/booking-api/internal/database"
	"github.com/rumahsehat/booking-api/internal/handler"
	db "github.com/rumahsehat/booking-api/internal/repository/db"
	"github.com/rumahsehat/booking-api/internal/service"
)

// cleanupLoop menghapus session kedaluwarsa dan login_attempts lama secara berkala.
// Sesuai architecture.md: "bersihkan session kedaluwarsa secara berkala".
func cleanupLoop(q *db.Queries) {
	ticker := time.NewTicker(15 * time.Minute)
	defer ticker.Stop()
	for range ticker.C {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		if n, err := q.DeleteExpiredSessions(ctx); err == nil {
			slog.Info("cleanup sessions", "deleted", n)
		}
		if _, err := q.DeleteOldLoginAttempts(ctx); err != nil {
			slog.Warn("cleanup login_attempts gagal", "err", err)
		}
		cancel()
	}
}

// main adalah entry point: baca config, sambungkan DB, wiring service, jalankan server.
func main() {
	cfg, err := config.Load()
	if err != nil {
		slog.Error("config tidak valid", "err", err)
		os.Exit(1)
	}

	ctx := context.Background()

	pool, err := database.New(ctx, cfg.DatabaseURL)
	if err != nil {
		slog.Error("tidak bisa menyambungkan database", "err", err)
		os.Exit(1)
	}
	defer pool.Close()

	// Wiring: repository (sqlc) → service → handler/router.
	q := db.New(pool)
	sessionTTL := time.Duration(cfg.SessionTTLHours) * time.Hour

	authSvc := service.NewAuthService(q, sessionTTL)
	doctorSvc := service.NewDoctorService(q)
	bookingSvc := service.NewBookingService(q, pool)
	adminSvc := service.NewAdminService(q, pool)

	// Bersihkan session kedaluwarsa & login_attempts lama tiap 15 menit.
	go cleanupLoop(q)

	routes := handler.Routes(q, authSvc, doctorSvc, bookingSvc, adminSvc,
		cfg.FrontendOrigin, cfg.CookieSecure, sessionTTL, pool)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           routes,
		ReadHeaderTimeout: 5 * time.Second,
	}

	// Jalankan server di goroutine agar main bisa menunggu sinyal shutdown.
	go func() {
		slog.Info("server berjalan", "addr", srv.Addr, "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server berhenti", "err", err)
			os.Exit(1)
		}
	}()

	// Tunggu Ctrl+C atau sinyal terminate, lalu shutdown dengan lancar.
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM)
	<-stop

	slog.Info("shutting down")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("shutdown gagal", "err", err)
	}
}
