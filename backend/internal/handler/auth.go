package handler

import (
	"net/http"
	"time"

	"github.com/rumahsehat/booking-api/internal/middleware"
	"github.com/rumahsehat/booking-api/internal/model"
	"github.com/rumahsehat/booking-api/internal/service"
)

// sessionCookieName adalah nama cookie session (sesuai architecture.md).
const sessionCookieName = "sid"

// AuthHandler menangani endpoint /api/auth/*.
type AuthHandler struct {
	auth   *service.AuthService
	secure bool // cookie Secure (true di produksi)
}

func NewAuthHandler(auth *service.AuthService, secure bool) *AuthHandler {
	return &AuthHandler{auth: auth, secure: secure}
}

type registerRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
	FullName string `json:"full_name"`
	Phone    string `json:"phone"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Register: POST /api/auth/register
func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, r, model.Validation("Body tidak valid."))
		return
	}

	res, err := h.auth.Register(r.Context(), service.RegisterInput{
		Email:    req.Email,
		FullName: req.FullName,
		Phone:    req.Phone,
		Password: req.Password,
	})
	if err != nil {
		WriteError(w, r, err)
		return
	}
	h.setSessionCookie(w, res)
	WriteJSON(w, http.StatusCreated, model.AuthResponse{User: res.User, CSRFToken: res.CSRFToken})
}

// Login: POST /api/auth/login
func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, r, model.Validation("Body tidak valid."))
		return
	}

	res, err := h.auth.Login(r.Context(), service.LoginInput{
		Email:    req.Email,
		Password: req.Password,
		IP:       clientIP(r),
	})
	if err != nil {
		WriteError(w, r, err)
		return
	}
	h.setSessionCookie(w, res)
	WriteJSON(w, http.StatusOK, model.AuthResponse{User: res.User, CSRFToken: res.CSRFToken})
}

// Logout: POST /api/auth/logout
func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	u, ok := middleware.CurrentUser(r.Context())
	if !ok {
		WriteError(w, r, model.Unauthorized("Silakan login terlebih dahulu."))
		return
	}
	if err := h.auth.Logout(r.Context(), u.TokenHash); err != nil {
		WriteError(w, r, err)
		return
	}
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   h.secure,
		SameSite: http.SameSiteLaxMode,
	})
	WriteJSON(w, http.StatusOK, map[string]string{"message": "Logout berhasil."})
}

// Me: GET /api/auth/me
func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	u, ok := middleware.CurrentUser(r.Context())
	if !ok {
		// 401 agar frontend tahu harus redirect ke /login.
		WriteError(w, r, model.Unauthorized("Silakan login terlebih dahulu."))
		return
	}
	WriteJSON(w, http.StatusOK, model.AuthResponse{
		User:      model.User{ID: u.UserID, Email: u.Email, FullName: u.FullName, Phone: u.Phone, Role: u.Role, CreatedAt: u.CreatedAt},
		CSRFToken: u.CSRFToken,
	})
}

// setSessionCookie menulis cookie sid dengan atribut keamanan sesuai architecture.md.
// Token asli hanya ada di cookie; DB menyimpan hash-nya.
func (h *AuthHandler) setSessionCookie(w http.ResponseWriter, res *service.SessionResult) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    res.Token,
		Path:     "/",
		Expires:  res.ExpiresAt,
		MaxAge:   int(time.Until(res.ExpiresAt).Seconds()),
		HttpOnly: true,
		Secure:   h.secure,
		SameSite: http.SameSiteLaxMode,
	})
}

// clientIP mengambil IP klien untuk disimpan di tabel sessions.
func clientIP(r *http.Request) string {
	return middleware.ClientIP(r)
}
