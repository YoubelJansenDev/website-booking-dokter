package handler

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"

	"github.com/rumahsehat/booking-api/internal/model"
)

// MaxBytes adalah batas ukuran body request (1 MB) agar tidak bisa disalahgunakan.
const MaxBytes int64 = 1 << 20

type errorBody struct {
	Error errorItem `json:"error"`
}

type errorItem struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

// WriteJSON menulis response JSON dengan status code.
func WriteJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// WriteError menulis error dalam format seragam. Error internal hanya di-log, tidak dikirim.
func WriteError(w http.ResponseWriter, r *http.Request, err error) {
	var ae *model.AppError
	if !errors.As(err, &ae) {
		ae = model.From(err)
	}

	if ae.Status >= 500 {
		slog.Error("request error", "method", r.Method, "path", r.URL.Path, "err", err)
	}

	WriteJSON(w, ae.Status, errorBody{Error: errorItem{Code: string(ae.Code), Message: ae.Message}})
}

// DecodeJSON membaca body JSON ke v dengan validasi: wajib satu objek, tidak boleh kosong.
func DecodeJSON(r *http.Request, v any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, MaxBytes)
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		if errors.Is(err, io.EOF) {
			return errors.New("body kosong")
		}
		return err
	}
	return nil
}
