package service

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/rumahsehat/booking-api/internal/model"
	database "github.com/rumahsehat/booking-api/internal/repository/db"
)

// AdminService menangani daftar booking per tanggal dan verifikasi kedatangan.
type AdminService struct {
	db   *database.Queries
	pool DBTX
}

func NewAdminService(db *database.Queries, pool DBTX) *AdminService {
	return &AdminService{db: db, pool: pool}
}

// ListByDate mengembalikan semua booking pada tanggal (Jakarta) untuk admin.
func (s *AdminService) ListByDate(ctx context.Context, date string) ([]model.AdminBooking, error) {
	d, err := parseDate(date)
	if err != nil {
		return nil, err
	}
	rows, err := s.db.ListBookingsByDate(ctx, dateToPG(d))
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil daftar booking.")
	}
	items := make([]model.AdminBooking, 0, len(rows))
	for _, r := range rows {
		items = append(items, model.AdminBooking{
			Booking: bookingFromRow(r.ID, r.Code, r.Status, r.Complaint, r.QueueNumber,
				r.CheckedInAt, r.CreatedAt, r.StartAt, r.EndAt, r.DoctorName),
			PatientName: r.PatientName,
		})
	}
	return items, nil
}

// Verify: cari booking berdasarkan kode, lalu dalam SATU transaksi ubah status jadi checked_in
// dan beri nomor antrian = max(dokter, hari) + 1. Advisory lock per dokter memastikan dua
// verifikasi bersamaan pada dokter yang sama tidak mendapat nomor yang sama.
func (s *AdminService) Verify(ctx context.Context, code, adminID string) (*model.AdminBooking, error) {
	code = strings.ToUpper(strings.TrimSpace(code))
	if len(code) < 4 || len(code) > 20 {
		return nil, model.Validation("Kode booking tidak valid.")
	}
	aid, err := parseUUID(adminID)
	if err != nil {
		return nil, err
	}

	found, err := s.db.GetBookingByCode(ctx, code)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, model.NotFound("Kode booking tidak ditemukan.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mencari kode booking.")
	}
	// Pesan spesifik agar admin tahu apa yang terjadi (aturan 7).
	switch found.Status {
	case database.BookingStatusCheckedIn:
		return nil, model.Conflict(model.CodeInvalidState, "Booking ini sudah diverifikasi.")
	case database.BookingStatusCancelled:
		return nil, model.Conflict(model.CodeInvalidState, "Booking ini sudah dibatalkan.")
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memulai transaksi.")
	}
	defer tx.Rollback(ctx)
	q := s.db.WithTx(tx)

	// Kunci per dokter+hari agar penomoran antrian serial.
	day := dateInJakarta(found.StartAt.Time)
	if err := advisoryLock(ctx, tx, "queue:"+found.DoctorID.String()+":"+day.Time.Format("2006-01-02")); err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengunci antrian.")
	}

	maxNo, err := q.MaxQueueNumber(ctx, database.MaxQueueNumberParams{
		DoctorID: found.DoctorID,
		Day:      day,
	})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal menghitung nomor antrian.")
	}
	nextNo := maxNo + 1

	row, err := q.VerifyBooking(ctx, database.VerifyBookingParams{
		ID:          found.ID,
		VerifiedBy:  aid,
		QueueNumber: &nextNo,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// Status berubah di antara pencarian dan update (race).
			return nil, model.Conflict(model.CodeInvalidState, "Booking tidak lagi berstatus confirmed.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memverifikasi booking.")
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal menyimpan verifikasi.")
	}

	full, err := s.db.GetBookingByCode(ctx, row.Code)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Verifikasi tersimpan, tetapi gagal dibaca.")
	}
	return &model.AdminBooking{
		Booking: bookingFromRow(full.ID, full.Code, full.Status, full.Complaint, full.QueueNumber,
			full.CheckedInAt, full.CreatedAt, full.StartAt, full.EndAt, full.DoctorName),
		PatientName: full.PatientName,
	}, nil
}
