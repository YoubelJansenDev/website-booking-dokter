// Tipe data yang dikirim/diterima dari backend (sesuai backend/internal/model).

export type Role = "patient" | "admin";

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  created_at: string;
}

export interface AuthResponse {
  user: User;
  csrf_token: string;
}

export interface Specialty {
  id: number;
  name: string;
}

export interface Doctor {
  id: string;
  name: string;
  specialty_id: number;
  specialty_name: string;
  bio: string | null;
  photo_url: string | null;
}

export interface DoctorList {
  items: Doctor[];
  total: number;
  page: number;
  limit: number;
}

export interface Slot {
  id: string;
  start_at: string;
  end_at: string;
}

export type BookingStatus = "confirmed" | "checked_in" | "cancelled";

export interface Booking {
  id: string;
  code: string;
  status: BookingStatus;
  complaint: string | null;
  queue_number: number | null;
  checked_in_at: string | null;
  created_at: string;
  doctor_name: string;
  start_at: string;
  end_at: string;
}

export interface AdminBooking extends Booking {
  patient_name: string;
}

export interface ApiErrorBody {
  error: { code: string; message: string };
}
