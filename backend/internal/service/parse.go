package service

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/rumahsehat/booking-api/internal/model"
	database "github.com/rumahsehat/booking-api/internal/repository/db"
)

// DBTX adalah bagian pgxpool yang dibutuhkan service untuk memulai transaksi.
// Dipisah sebagai interface agar mudah di-mock saat unit test.
type DBTX interface {
	Begin(ctx context.Context) (pgx.Tx, error)
}

var jakarta = func() *time.Location {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		// Fallback: WIB = UTC+7. Tidak akan pernah terjadi di install normal.
		return time.FixedZone("WIB", 7*3600)
	}
	return loc
}()

// parseUUID mengubah string UUID menjadi pgtype.UUID. Error 400 jika tidak valid.
func parseUUID(s string) (pgtype.UUID, error) {
	var u pgtype.UUID
	if err := u.Scan(s); err != nil {
		return u, model.Validation("ID tidak valid.")
	}
	return u, nil
}

// parseDate mengubah "YYYY-MM-DD" menjadi time.Time (tengah malam UTC).
// Dipakai untuk membandingkan dengan (start_at AT TIME ZONE 'Asia/Jakarta')::date di query.
func parseDate(s string) (time.Time, error) {
	d, err := time.Parse("2006-01-02", s)
	if err != nil {
		return time.Time{}, model.Validation("Tanggal harus format YYYY-MM-DD.")
	}
	return d, nil
}

// dateToPG membungkus time.Time (hasil parseDate) menjadi pgtype.Date untuk parameter query.
func dateToPG(t time.Time) pgtype.Date {
	return pgtype.Date{Time: t, Valid: true}
}

// dateInJakarta mengambil YYYY-MM-DD (sebagai time.Time tengah malam UTC) dari suatu
// waktu absolut, menurut zona Jakarta. Hasilnya cocok untuk parameter ::date di query.
func dateInJakarta(t time.Time) pgtype.Date {
	y, m, d := t.In(jakarta).Date()
	return pgtype.Date{Time: time.Date(y, m, d, 0, 0, 0, 0, time.UTC), Valid: true}
}

// bookingFromRow mengubah hasil query sqlc menjadi model.Booking untuk klien.
func bookingFromRow(id pgtype.UUID, code string, status database.BookingStatus, complaint *string,
	queue *int32, checkedIn, created, startAt, endAt pgtype.Timestamptz, doctorName string) model.Booking {

	b := model.Booking{
		ID:         id.String(),
		Code:       code,
		Status:     string(status),
		Complaint:  complaint,
		CreatedAt:  created.Time,
		DoctorName: doctorName,
		StartAt:    startAt.Time,
		EndAt:      endAt.Time,
	}
	if queue != nil {
		v := *queue
		b.QueueNumber = &v
	}
	if checkedIn.Valid {
		t := checkedIn.Time
		b.CheckedInAt = &t
	}
	return b
}
