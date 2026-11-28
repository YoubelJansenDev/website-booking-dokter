package handler

import (
	"net/http"
	"strconv"

	"github.com/rumahsehat/booking-api/internal/model"
	"github.com/rumahsehat/booking-api/internal/service"
)

// DoctorHandler menangani endpoint publik /api/specialties dan /api/doctors.
type DoctorHandler struct {
	doctors *service.DoctorService
}

func NewDoctorHandler(doctors *service.DoctorService) *DoctorHandler {
	return &DoctorHandler{doctors: doctors}
}

// Specialties: GET /api/specialties
func (h *DoctorHandler) Specialties(w http.ResponseWriter, r *http.Request) {
	items, err := h.doctors.Specialties(r.Context())
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]any{"items": items})
}

// List: GET /api/doctors?specialty=&q=&page=
func (h *DoctorHandler) List(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()

	// specialty opsional; jika diisi harus angka valid.
	var specialtyID *int32
	if s := q.Get("specialty"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil || n < 1 {
			WriteError(w, r, model.Validation("Filter specialty tidak valid."))
			return
		}
		id := int32(n)
		specialtyID = &id
	}

	page := int32(1)
	if p := q.Get("page"); p != "" {
		n, err := strconv.Atoi(p)
		if err != nil || n < 1 {
			WriteError(w, r, model.Validation("Page tidak valid."))
			return
		}
		page = int32(n)
	}

	result, err := h.doctors.List(r.Context(), service.DoctorFilter{
		SpecialtyID: specialtyID,
		Query:       q.Get("q"),
		Page:        page,
	})
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, result)
}

// Get: GET /api/doctors/{id}
func (h *DoctorHandler) Get(w http.ResponseWriter, r *http.Request) {
	doc, err := h.doctors.Get(r.Context(), r.PathValue("id"))
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, doc)
}

// Slots: GET /api/doctors/{id}/slots?date=YYYY-MM-DD
func (h *DoctorHandler) Slots(w http.ResponseWriter, r *http.Request) {
	date := r.URL.Query().Get("date")
	if date == "" {
		WriteError(w, r, model.Validation("Parameter date wajib diisi (YYYY-MM-DD)."))
		return
	}
	slots, err := h.doctors.AvailableSlots(r.Context(), r.PathValue("id"), date)
	if err != nil {
		WriteError(w, r, err)
		return
	}
	WriteJSON(w, http.StatusOK, map[string]any{"items": slots})
}
