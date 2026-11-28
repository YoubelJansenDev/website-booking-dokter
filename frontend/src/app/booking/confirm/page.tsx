"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatTime, toJakartaDate } from "@/lib/date";
import type { Booking, Doctor, Slot } from "@/types";
import { Button } from "@/components/ui/Button";
import { Field, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

// ConfirmPage dibungkus Suspense karena useSearchParams() membaca query string saat render
// (wajib di Next.js 15 agar halaman bisa di-prerender sebagai shell).
export default function ConfirmPage() {
  return (
    <Suspense fallback={<div className="container-page py-12 text-text-muted">Memuat…</div>}>
      <ConfirmContent />
    </Suspense>
  );
}

function ConfirmContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();

  const doctorId = searchParams.get("doctor") ?? "";
  const slotId = searchParams.get("slot") ?? "";

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [complaint, setComplaint] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Wajib login. Setelah login kembali ke halaman ini.
  useEffect(() => {
    if (!authLoading && !user) {
      const next = encodeURIComponent(`/booking/confirm?doctor=${doctorId}&slot=${slotId}`);
      router.push(`/login?next=${next}`);
    }
  }, [authLoading, user, router, doctorId, slotId]);

  // Ambil detail dokter + slot. Slot dicari di daftar tersedia pada tanggalnya
  // (backend tidak menyediakan endpoint slot-tunggal; list per tanggal cukup).
  useEffect(() => {
    if (!doctorId || !slotId) {
      setLoadError("Parameter tidak lengkap. Mulai lagi dari halaman dokter.");
      return;
    }
    const ctrl = new AbortController();

    (async () => {
      try {
        const d = await api.get<Doctor>(`/api/doctors/${doctorId}`, ctrl.signal);
        if (!d) return;
        // Perlu tanggal Jakarta dari slot: kita tidak punya start_at, jadi coba 7 hari ke depan.
        let found: Slot | null = null;
        for (let i = 0; i < 7 && !found; i++) {
          const date = toJakartaDate(new Date(Date.now() + i * 86_400_000));
          const res = await api.get<{ items: Slot[] }>(`/api/doctors/${doctorId}/slots?date=${date}`, ctrl.signal);
          found = res.items.find((s) => s.id === slotId) ?? null;
        }
        setDoctor(d);
        if (found) setSlot(found);
        else setLoadError("Slot yang dipilih sudah tidak tersedia. Silakan pilih jam lain.");
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setLoadError(e instanceof ApiError ? e.message : "Gagal memuat data.");
      }
    })();

    return () => ctrl.abort();
  }, [doctorId, slotId]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!slot) return;
    if (complaint.length > 500) {
      setFormError("Keluhan maksimal 500 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      const b = await api.post<Booking>("/api/bookings", { slot_id: slot.id, complaint: complaint.trim() });
      toast.show("success", "Booking berhasil dibuat.");
      router.push(`/bookings/${b.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(
          err.code === "SLOT_TAKEN"
            ? "Maaf, slot ini baru saja diambil orang lain. Silakan pilih jam lain."
            : err.message,
        );
      } else {
        setFormError("Gagal membuat booking. Coba lagi.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading) {
    return <div className="container-page py-12 text-text-muted">Memuat…</div>;
  }

  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto max-w-2xl">
        <h1 className="text-[28px] text-deep md:text-[40px]">Konfirmasi booking</h1>
        <p className="mt-2 text-text-muted">Periksa kembali jadwal Anda sebelum konfirmasi.</p>

        {loadError ? (
          <div role="alert" className="mt-6 rounded-card border border-danger/20 bg-danger-bg p-6 text-danger">
            <p className="font-semibold">Tidak bisa melanjutkan.</p>
            <p className="mt-1 text-sm">{loadError}</p>
            <Link href="/doctors" className="mt-4 inline-block font-semibold underline">
              Kembali ke daftar dokter
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-[1fr_1.2fr]">
            {/* Ringkasan */}
            <section aria-labelledby="summary" className="rounded-card border border-border bg-white p-5 shadow-card md:self-start">
              <h2 id="summary" className="text-xl text-deep">Ringkasan</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-text-muted">Dokter</dt>
                  <dd className="font-semibold text-text">{doctor?.name ?? "…"}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Pasien</dt>
                  <dd className="font-semibold text-text">{user?.full_name}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Tanggal</dt>
                  <dd className="font-semibold text-text">{slot ? formatDate(slot.start_at) : "…"}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Jam</dt>
                  <dd className="font-semibold text-text">
                    {slot ? `${formatTime(slot.start_at)}–${formatTime(slot.end_at)} WIB` : "…"}
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Lokasi</dt>
                  <dd className="font-semibold text-text">Klinik Rumah Sehat</dd>
                </div>
              </dl>
            </section>

            {/* Keluhan + konfirmasi */}
            <form onSubmit={submit} className="space-y-4 rounded-card border border-border bg-white p-5 shadow-card">
              <Field
                label="Keluhan singkat (opsional)"
                htmlFor="complaint"
                error={formError ?? undefined}
                hint={`${complaint.length}/500 karakter. Jangan tulis data sensitif yang tidak perlu.`}
              >
                <Textarea
                  id="complaint"
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  maxLength={500}
                  placeholder="Mis. demam sejak 2 hari, sakit kepala."
                  invalid={!!formError}
                />
              </Field>

              <Button type="submit" className="w-full" loading={submitting} disabled={!slot || !doctor}>
                Konfirmasi booking
              </Button>
              <p className="text-center text-xs text-text-muted">
                Dengan konfirmasi, Anda setuju datang sesuai jadwal yang dipilih.
              </p>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
