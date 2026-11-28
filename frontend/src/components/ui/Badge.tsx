import type { BookingStatus } from "@/types";

type Kind = "checked_in" | "confirmed" | "cancelled" | "neutral";

// Badge status pil kecil. Warga selalu disertai teks, bukan warna saja (a11y).
const styles: Record<Kind, string> = {
  checked_in: "bg-success-bg text-success",
  confirmed: "bg-pending-bg text-pending",
  cancelled: "bg-danger-bg text-danger",
  neutral: "bg-surface text-text-muted",
};

const label: Record<Kind, string> = {
  checked_in: "Terverifikasi",
  confirmed: "Menunggu datang",
  cancelled: "Dibatalkan",
  neutral: "",
};

export function StatusBadge({ status, children }: { status: BookingStatus | "neutral"; children?: React.ReactNode }) {
  const k: Kind = status;
  return (
    <span className={`inline-flex items-center gap-1 rounded-pill px-3 py-1 text-xs font-semibold ${styles[k]}`}>
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {children ?? label[k]}
    </span>
  );
}

// Badge lilac untuk spesialis di kartu dokter.
export function SpecialtyBadge({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-pill bg-lilac px-3 py-1 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}
