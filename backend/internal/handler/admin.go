package handler

import (
	"net/http"

	"github.com/rumahsehat/booking-api/internal/middleware"
	"github.com/rumahsehat/booking-api/internal/model"
	"github.com/rumahsehat/booking-api/internal/service"
)

// AdminHandler menangani endpoint /api/admin/*.
// Otorisasi (role = admin) dicek oleh middleware RequireAdmin di router, bukan di sini.
type AdminHandler struct {
	admin *service.AdminService
}

func NewAdminHandler(admin *service.AdminService) *AdminHandler {
	return &AdminHandler{admin: admin}
}

type verifyRequest struct {
	Code string `json:"code"`
}

// ListBookings: GET /api/admin/bookings?date=YYYY-MM-DD
func (h *AdminHandler) ListBookings(w http.ResponseWriter, r *http.Request) {
	date := r.URL.Query().Get("date")
	if date == "" {
		WriteError(w, r, model.Validation("Parameter date wajib diisi (YYYY-MM-DD)."))
		return
	}
	items, err := h.admin.ListByDate(r.Context(), date)
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// Verify: POST /api/admin/bookings/verify  body: { "code": "BK-XXXXXX" }
func (h *AdminHandler) Verify(w http.ResponseWriter, r *http.Request) {
	var req verifyRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, r, model.Validation("Body tidak valid."))
		return
	}

	u, _ := middleware.CurrentUser(r.Context())
	b, err := h.admin.Verify(r.Context(), req.Code, u.UserID)
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, b)
}
