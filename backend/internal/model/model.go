package model

import "time"

// User adalah data user yang aman dikirim ke klien (tanpa password_hash).
type User struct {
	ID        string    `json:"id"`
	Email     string    `json:"email"`
	FullName  string    `json:"full_name"`
	Phone     *string   `json:"phone"`
	Role      string    `json:"role"`
	CreatedAt time.Time `json:"created_at"`
}

// AuthResponse adalah response register/login/me: data user + csrf_token.
// csrf_token harus dikirim kembali klien lewat header X-CSRF-Token untuk request POST/PUT/DELETE.
type AuthResponse struct {
	User      User   `json:"user"`
	CSRFToken string `json:"csrf_token"`
}

type Specialty struct {
	ID   int32  `json:"id"`
	Name string `json:"name"`
}

type Doctor struct {
	ID            string  `json:"id"`
	Name          string  `json:"name"`
	SpecialtyID   int32   `json:"specialty_id"`
	SpecialtyName string  `json:"specialty_name"`
	Bio           *string `json:"bio"`
	PhotoURL      *string `json:"photo_url"`
}

type DoctorList struct {
	Items []Doctor `json:"items"`
	Total int64    `json:"total"`
	Page  int32    `json:"page"`
	Limit int32    `json:"limit"`
}

type Slot struct {
	ID      string    `json:"id"`
	StartAt time.Time `json:"start_at"`
	EndAt   time.Time `json:"end_at"`
}

// Booking adalah bentuk booking yang dikirim ke klien (pasien).
type Booking struct {
	ID          string     `json:"id"`
	Code        string     `json:"code"`
	Status      string     `json:"status"`
	Complaint   *string    `json:"complaint"`
	QueueNumber *int32     `json:"queue_number"`
	CheckedInAt *time.Time `json:"checked_in_at"`
	CreatedAt   time.Time  `json:"created_at"`
	DoctorName  string     `json:"doctor_name"`
	StartAt     time.Time  `json:"start_at"`
	EndAt       time.Time  `json:"end_at"`
}

// AdminBooking menambahkan nama pasien untuk tampilan admin.
type AdminBooking struct {
	Booking
	PatientName string `json:"patient_name"`
}
