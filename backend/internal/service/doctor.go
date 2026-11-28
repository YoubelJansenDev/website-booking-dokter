package service

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/rumahsehat/booking-api/internal/model"
	database "github.com/rumahsehat/booking-api/internal/repository/db"
)

// DoctorService menangani pencarian dokter dan slot tersedia.
type DoctorService struct {
	db *database.Queries
}

func NewDoctorService(db *database.Queries) *DoctorService {
	return &DoctorService{db: db}
}

type DoctorFilter struct {
	SpecialtyID *int32
	Query       string
	Page        int32
	Limit       int32
}

// List mengembalikan dokter aktif sesuai filter dengan pagination.
func (s *DoctorService) List(ctx context.Context, f DoctorFilter) (*model.DoctorList, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.Limit < 1 || f.Limit > 50 {
		f.Limit = 12
	}
	offset := (f.Page - 1) * f.Limit

	params := database.ListDoctorsParams{Limit: f.Limit, Offset: offset}
	if f.SpecialtyID != nil {
		params.SpecialtyID = f.SpecialtyID
	}
	if q := strings.TrimSpace(f.Query); q != "" {
		params.Q = &q
	}

	rows, err := s.db.ListDoctors(ctx, params)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil daftar dokter.")
	}

	total, err := s.db.CountDoctors(ctx, database.CountDoctorsParams{
		SpecialtyID: params.SpecialtyID,
		Q:           params.Q,
	})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal menghitung dokter.")
	}

	items := make([]model.Doctor, 0, len(rows))
	for _, r := range rows {
		items = append(items, model.Doctor{
			ID:            r.ID.String(),
			Name:          r.Name,
			SpecialtyID:   r.SpecialtyID,
			SpecialtyName: r.SpecialtyName,
			Bio:           r.Bio,
			PhotoURL:      r.PhotoUrl,
		})
	}

	return &model.DoctorList{Items: items, Total: total, Page: f.Page, Limit: f.Limit}, nil
}

// Specialties mengembalikan semua spesialis.
func (s *DoctorService) Specialties(ctx context.Context) ([]model.Specialty, error) {
	rows, err := s.db.ListSpecialties(ctx)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil spesialis.")
	}
	items := make([]model.Specialty, 0, len(rows))
	for _, r := range rows {
		items = append(items, model.Specialty{ID: r.ID, Name: r.Name})
	}
	return items, nil
}

// Get mengembalikan detail satu dokter. 404 jika tidak ada/tidak aktif.
func (s *DoctorService) Get(ctx context.Context, id string) (*model.Doctor, error) {
	uid, err := parseUUID(id)
	if err != nil {
		return nil, model.Validation("ID dokter tidak valid.")
	}
	row, err := s.db.GetDoctor(ctx, uid)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, model.NotFound("Dokter tidak ditemukan.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil dokter.")
	}
	return &model.Doctor{
		ID:            row.ID.String(),
		Name:          row.Name,
		SpecialtyID:   row.SpecialtyID,
		SpecialtyName: row.SpecialtyName,
		Bio:           row.Bio,
		PhotoURL:      row.PhotoUrl,
	}, nil
}

// AvailableSlots mengembalikan slot dokter pada tanggal YYYY-MM-DD (Jakarta)
// yang belum lewat dan belum dibooking.
func (s *DoctorService) AvailableSlots(ctx context.Context, doctorID, date string) ([]model.Slot, error) {
	uid, err := parseUUID(doctorID)
	if err != nil {
		return nil, model.Validation("ID dokter tidak valid.")
	}
	d, err := parseDate(date)
	if err != nil {
		return nil, err
	}

	rows, err := s.db.ListAvailableSlots(ctx, database.ListAvailableSlotsParams{
		DoctorID: uid,
		Day:      pgtype.Date{Time: d, Valid: true},
	})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil slot.")
	}

	items := make([]model.Slot, 0, len(rows))
	for _, r := range rows {
		items = append(items, model.Slot{ID: r.ID.String(), StartAt: r.StartAt.Time, EndAt: r.EndAt.Time})
	}
	return items, nil
}
