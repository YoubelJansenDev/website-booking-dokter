package handler

import (
	"net/http"

	"github.com/rumahsehat/booking-api/internal/middleware"
	"github.com/rumahsehat/booking-api/internal/model"
	"github.com/rumahsehat/booking-api/internal/service"
)

// BookingHandler menangani endpoint pasien /api/bookings.
// Semua endpoint di sini wajib login; kepemilikan dicek di service.
type BookingHandler struct {
	bookings *service.BookingService
}

func NewBookingHandler(bookings *service.BookingService) *BookingHandler {
	return &BookingHandler{bookings: bookings}
}

type createBookingRequest struct {
	SlotID    string `json:"slot_id"`
	Complaint string `json:"complaint"`
}

// Create: POST /api/bookings
func (h *BookingHandler) Create(w http.ResponseWriter, r *http.Request) {
	var req createBookingRequest
	if err := DecodeJSON(r, &req); err != nil {
		WriteError(w, r, model.Validation("Body tidak valid."))
		return
	}

	u, _ := middleware.CurrentUser(r.Context())
	b, err := h.bookings.Create(r.Context(), service.CreateBookingInput{
		UserID:    u.UserID,
		SlotID:    req.SlotID,
		Complaint: req.Complaint,
	})
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusCreated, b)
}

// List: GET /api/bookings
func (h *BookingHandler) List(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.CurrentUser(r.Context())
	items, err := h.bookings.ListByUser(r.Context(), u.UserID)
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// Get: GET /api/bookings/{id}
func (h *BookingHandler) Get(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.CurrentUser(r.Context())
	b, err := h.bookings.GetByUser(r.Context(), u.UserID, r.PathValue("id"))
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, b)
}

// Cancel: POST /api/bookings/{id}/cancel
func (h *BookingHandler) Cancel(w http.ResponseWriter, r *http.Request) {
	u, _ := middleware.CurrentUser(r.Context())
	b, err := h.bookings.Cancel(r.Context(), u.UserID, r.PathValue("id"))
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, b)
}
