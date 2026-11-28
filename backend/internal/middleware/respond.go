package middleware

import (
	"encoding/json"
	"net/http"

	"github.com/rumahsehat/booking-api/internal/model"
)

// writeErr menulis error seragam dari middleware tanpa import package handler.
func writeErr(w http.ResponseWriter, err *model.AppError) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(err.Status)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"error": map[string]string{"code": string(err.Code), "message": err.Message},
	})
}
