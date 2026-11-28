package model

import "errors"

// Code adalah kode error seragam yang dikirim ke klien.
// Format: { "error": { "code": "...", "message": "..." } }
type Code string

const (
	CodeValidation   Code = "VALIDATION_ERROR"
	CodeUnauthorized Code = "UNAUTHORIZED"
	CodeForbidden    Code = "FORBIDDEN"
	CodeNotFound     Code = "NOT_FOUND"
	CodeSlotTaken    Code = "SLOT_TAKEN"
	CodeConflict     Code = "CONFLICT"
	CodeInvalidState Code = "INVALID_STATE"
	CodeRateLimited  Code = "RATE_LIMITED"
	CodeInternal     Code = "INTERNAL_ERROR"
)

// AppError adalah error yang aman dikirim ke klien (pesan sudah ditentukan).
type AppError struct {
	Status  int
	Code    Code
	Message string
	Err     error // error internal; jangan pernah dikirim ke klien
}

func (e *AppError) Error() string {
	if e.Err != nil {
		return e.Message + ": " + e.Err.Error()
	}
	return e.Message
}

func (e *AppError) Unwrap() error { return e.Err }

func New(status int, code Code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message}
}

func Wrap(err error, status int, code Code, message string) *AppError {
	return &AppError{Status: status, Code: code, Message: message, Err: err}
}

func Validation(message string) *AppError {
	return New(400, CodeValidation, message)
}

func Unauthorized(message string) *AppError {
	return New(401, CodeUnauthorized, message)
}

func Forbidden(message string) *AppError {
	return New(403, CodeForbidden, message)
}

func NotFound(message string) *AppError {
	return New(404, CodeNotFound, message)
}

func Conflict(code Code, message string) *AppError {
	return New(409, code, message)
}

func RateLimited(message string) *AppError {
	return New(429, CodeRateLimited, message)
}

// From mengubah error apa pun menjadi *AppError. Error tak dikenal menjadi 500
// dengan pesan generik agar detail internal tidak bocor ke klien.
func From(err error) *AppError {
	var ae *AppError
	if errors.As(err, &ae) {
		return ae
	}
	return Wrap(err, 500, CodeInternal, "Terjadi kesalahan di server.")
}

// IsUniqueViolation membaca error pgx untuk pelanggaran UNIQUE (SQLSTATE 23505).
// Dipakai untuk menerjemahkan double booking menjadi 409.
func IsUniqueViolation(err error) bool {
	var pgErr interface{ SQLState() string }
	if errors.As(err, &pgErr) {
		return pgErr.SQLState() == "23505"
	}
	return false
}
