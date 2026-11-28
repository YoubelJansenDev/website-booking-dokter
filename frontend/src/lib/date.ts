// Util waktu. Backend menyimpan UTC (TIMESTAMPTZ); tampilan selalu Asia/Jakarta.

const TZ = "Asia/Jakarta";

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  });
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TZ,
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    timeZone: TZ,
  });
}

export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`;
}

// todayJakarta / addDays: menghasilkan "YYYY-MM-DD" menurut tanggal Jakarta.
// Dipakai sebagai parameter ?date= untuk endpoint backend.
export function toJakartaDate(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TZ,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function todayJakarta(): string {
  return toJakartaDate(new Date());
}

// dateRange: n tanggal mulai hari ini (Jakarta), sebagai daftar objek tanggal
// dengan label singkat (nama hari) untuk pemilih tanggal horizontal.
export interface DayOption {
  iso: string; // YYYY-MM-DD (Jakarta)
  weekday: string; // mis. "Sen"
  day: number;
  month: string; // mis. "Nov"
}

export function nextDays(n: number): DayOption[] {
  const out: DayOption[] = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    const d = new Date(now.getTime() + i * 86_400_000);
    out.push({
      iso: toJakartaDate(d),
      weekday: d.toLocaleDateString("id-ID", { weekday: "short", timeZone: TZ }),
      day: Number(d.toLocaleDateString("id-ID", { day: "numeric", timeZone: TZ })),
      month: d.toLocaleDateString("id-ID", { month: "short", timeZone: TZ }),
    });
  }
  return out;
}
