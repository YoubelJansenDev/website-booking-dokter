package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
)

// Config menampung semua nilai dari environment (.env).
// Tidak ada nilai default untuk DATABASE_URL: kalau kosong, aplikasi harus gagal jalan,
// karena tidak ada cara aman untuk "menebak" kredensial database.
type Config struct {
	AppEnv          string
	Port            string
	DatabaseURL     string
	FrontendOrigin  string
	SessionTTLHours int
	CookieSecure    bool
}

// Load membaca environment. File .env (jika ada) hanya mengisi variabel yang
// belum di-set di OS, jadi variabel OS tetap menang (berguna saat deploy).
func Load() (Config, error) {
	_ = loadDotEnv(".env")

	cfg := Config{
		AppEnv:          getEnv("APP_ENV", "development"),
		Port:            getEnv("PORT", "8080"),
		DatabaseURL:     os.Getenv("DATABASE_URL"),
		FrontendOrigin:  getEnv("FRONTEND_ORIGIN", "http://localhost:3000"),
		SessionTTLHours: getEnvInt("SESSION_TTL_HOURS", 168),
		CookieSecure:    getEnvBool("COOKIE_SECURE", false),
	}

	if cfg.DatabaseURL == "" {
		return cfg, fmt.Errorf("DATABASE_URL kosong, isi di file .env")
	}

	return cfg, nil
}

// loadDotEnv membaca file .env sederhana (format KEY=VALUE) ke environment.
// File .env tidak perlu ada; jika tidak ada, fungsi ini diabaikan.
func loadDotEnv(path string) error {
	b, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		// Lewati baris kosong dan komentar.
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, value, found := strings.Cut(line, "=")
		if !found {
			continue
		}
		key = strings.TrimSpace(key)
		value = strings.TrimSpace(value)
		// Jangan menimpa variabel yang sudah ada di OS.
		if os.Getenv(key) == "" {
			os.Setenv(key, value)
		}
	}
	return nil
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		return fallback
	}
	n, err := strconv.Atoi(v)
	if err != nil {
		return fallback
	}
	return n
}

func getEnvBool(key string, fallback bool) bool {
	v := strings.ToLower(strings.TrimSpace(os.Getenv(key)))
	if v == "" {
		return fallback
	}
	return v == "true" || v == "1"
}
