package service

import (
	"context"
	"crypto/rand"
	"errors"
	"math/big"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/rumahsehat/booking-api/internal/model"
	database "github.com/rumahsehat/booking-api/internal/repository/db"
)

// bookingCodeAlphabet memakai huruf besar + angka tanpa karakter yang mirip (O/0, I/1)
// agar kode mudah dibaca dan diketik ulang oleh admin.
const bookingCodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

// BookingService menangani pembuatan, riwayat, detail, pembatalan booking,
// serta verifikasi admin (dipisah sebagai AdminService di bawah).
type BookingService struct {
	db   *database.Queries
	pool DBTX
}

func NewBookingService(db *database.Queries, pool DBTX) *BookingService {
	return &BookingService{db: db, pool: pool}
}

type CreateBookingInput struct {
	UserID    string
	SlotID    string
	Complaint string
}

// Create membuat booking baru dalam satu transaksi:
//  1. kunci slot (advisory lock) agar dua request bersamaan pada slot sama tidak lolos bersamaan,
//  2. validasi: slot ada, belum lewat, pasien tidak punya booking lain di jam yang sama,
//  3. insert booking. Unique partial index tetap menjadi penjaga terakhir dari DB.
func (s *BookingService) Create(ctx context.Context, in CreateBookingInput) (*model.Booking, error) {
	userID, err := parseUUID(in.UserID)
	if err != nil {
		return nil, err
	}
	slotID, err := parseUUID(in.SlotID)
	if err != nil {
		return nil, err
	}
	complaint := strings.TrimSpace(in.Complaint)
	if len(complaint) > 500 {
		return nil, model.Validation("Keluhan maksimal 500 karakter.")
	}
	var complaintPtr *string
	if complaint != "" {
		complaintPtr = &complaint
	}

	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memulai transaksi.")
	}
	defer tx.Rollback(ctx)
	q := s.db.WithTx(tx)

	// Kunci serial per slot: request lain untuk slot yang sama menunggu transaksi ini selesai.
	if err := advisoryLock(ctx, tx, "slot:"+slotID.String()); err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengunci slot.")
	}

	slot, err := q.GetSlot(ctx, slotID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, model.NotFound("Slot tidak ditemukan.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memeriksa slot.")
	}
	if !slot.StartAt.Time.After(time.Now()) {
		return nil, model.Conflict(model.CodeInvalidState, "Slot sudah lewat, tidak bisa dibooking.")
	}

	// Aturan 4: satu pasien tidak boleh punya dua booking aktif pada jam yang sama.
	n, err := q.CountActiveUserBookingsAtTime(ctx, database.CountActiveUserBookingsAtTimeParams{
		UserID:  userID,
		StartAt: slot.StartAt,
	})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal memeriksa booking Anda.")
	}
	if n > 0 {
		return nil, model.Conflict(model.CodeConflict, "Anda sudah punya booking pada jam yang sama.")
	}

	code, err := generateBookingCode()
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat kode booking.")
	}

	row, err := q.CreateBooking(ctx, database.CreateBookingParams{
		Code:      code,
		UserID:    userID,
		SlotID:    slotID,
		Complaint: complaintPtr,
	})
	if err != nil {
		if model.IsUniqueViolation(err) {
			// Dijaga oleh uq_active_booking_per_slot: slot baru saja diambil orang lain.
			return nil, model.Conflict(model.CodeSlotTaken, "Slot sudah dipesan orang lain.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membuat booking.")
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal menyimpan booking.")
	}

	// Ambil ulang dengan join agar response lengkap (nama dokter, jam).
	full, err := s.db.GetBookingByUser(ctx, database.GetBookingByUserParams{ID: row.ID, UserID: userID})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Booking tersimpan, tetapi gagal dibaca.")
	}
	b := bookingFromRow(full.ID, full.Code, full.Status, full.Complaint, full.QueueNumber,
		full.CheckedInAt, full.CreatedAt, full.StartAt, full.EndAt, full.DoctorName)
	return &b, nil
}

// ListByUser mengembalikan semua booking milik pasien (terbaru dulu).
func (s *BookingService) ListByUser(ctx context.Context, userID string) ([]model.Booking, error) {
	uid, err := parseUUID(userID)
	if err != nil {
		return nil, err
	}
	rows, err := s.db.ListBookingsByUser(ctx, uid)
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil booking.")
	}
	items := make([]model.Booking, 0, len(rows))
	for _, r := range rows {
		items = append(items, bookingFromRow(r.ID, r.Code, r.Status, r.Complaint, r.QueueNumber,
			r.CheckedInAt, r.CreatedAt, r.StartAt, r.EndAt, r.DoctorName))
	}
	return items, nil
}

// GetByUser mengembalikan detail booking HANYA jika milik pasien tersebut.
func (s *BookingService) GetByUser(ctx context.Context, userID, bookingID string) (*model.Booking, error) {
	uid, err := parseUUID(userID)
	if err != nil {
		return nil, err
	}
	bid, err := parseUUID(bookingID)
	if err != nil {
		return nil, err
	}
	row, err := s.db.GetBookingByUser(ctx, database.GetBookingByUserParams{ID: bid, UserID: uid})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			// Sengaja 404 (bukan 403) agar tidak membocorkan bahwa booking itu ada.
			return nil, model.NotFound("Booking tidak ditemukan.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal mengambil booking.")
	}
	b := bookingFromRow(row.ID, row.Code, row.Status, row.Complaint, row.QueueNumber,
		row.CheckedInAt, row.CreatedAt, row.StartAt, row.EndAt, row.DoctorName)
	return &b, nil
}

// Cancel membatalkan booking milik pasien yang masih confirmed.
func (s *BookingService) Cancel(ctx context.Context, userID, bookingID string) (*model.Booking, error) {
	uid, err := parseUUID(userID)
	if err != nil {
		return nil, err
	}
	bid, err := parseUUID(bookingID)
	if err != nil {
		return nil, err
	}

	// Cek kepemilikan dulu. GetByUser sudah mengembalikan 404 jika bukan miliknya.
	if _, err := s.GetByUser(ctx, userID, bookingID); err != nil {
		return nil, err
	}

	row, err := s.db.CancelBooking(ctx, database.CancelBookingParams{ID: bid, UserID: uid})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, model.Conflict(model.CodeInvalidState, "Hanya booking berstatus confirmed yang bisa dibatalkan.")
		}
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membatalkan booking.")
	}

	full, err := s.db.GetBookingByUser(ctx, database.GetBookingByUserParams{ID: row.ID, UserID: uid})
	if err != nil {
		return nil, model.Wrap(err, 500, model.CodeInternal, "Gagal membaca booking setelah pembatalan.")
	}
	b := bookingFromRow(full.ID, full.Code, full.Status, full.Complaint, full.QueueNumber,
		full.CheckedInAt, full.CreatedAt, full.StartAt, full.EndAt, full.DoctorName)
	return &b, nil
}

// --- helper ---

// advisoryLock memakai pg_advisory_xact_lock: kunci hidup selama transaksi, lepas otomatis
// saat commit/rollback. Kunci dibuat dari hashtext(key) agar bisa dipakai untuk string apa pun.
func advisoryLock(ctx context.Context, tx pgx.Tx, key string) error {
	_, err := tx.Exec(ctx, "SELECT pg_advisory_xact_lock(hashtext($1))", key)
	return err
}

// generateBookingCode menghasilkan kode acak seperti "BK-7F3K9Q".
func generateBookingCode() (string, error) {
	code := make([]byte, 6)
	for i := range code {
		idx, err := rand.Int(rand.Reader, big.NewInt(int64(len(bookingCodeAlphabet))))
		if err != nil {
			return "", err
		}
		code[i] = bookingCodeAlphabet[idx.Int64()]
	}
	return "BK-" + string(code), nil
}
