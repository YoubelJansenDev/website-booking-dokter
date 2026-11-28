"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/date";
import type { Booking } from "@/types";
import { StatusBadge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { BookingQR } from "@/components/booking/BookingQR";

type State =
  | { status: "loading" }
  | { status: "loaded"; booking: Booking }
  | { status: "notfound" }
  | { status: "error"; message: string };

export default function BookingDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();

  const [state, setState] = useState<State>({ status: "loading" });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push(`/login?next=/bookings/${id}`);
      return;
    }
    if (!id) {
      setState({ status: "notfound" });
      return;
    }
    const ctrl = new AbortController();
    setState({ status: "loading" });
    api
      .get<Booking>(`/api/bookings/${id}`, ctrl.signal)
      .then((b) => setState({ status: "loaded", booking: b }))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        if (e instanceof ApiError && e.status === 404) setState({ status: "notfound" });
        else setState({ status: "error", message: e instanceof ApiError ? e.message : "Gagal memuat booking." });
      });
    return () => ctrl.abort();
  }, [id, user, authLoading, router]);

  async function cancel() {
    if (state.status !== "loaded") return;
    setCancelling(true);
    setCancelError(null);
    try {
      const updated = await api.post<Booking>(`/api/bookings/${state.booking.id}/cancel`);
      setState({ status: "loaded", booking: updated });
      setDialogOpen(false);
      toast.show("success", "Booking berhasil dibatalkan. Slot kembali tersedia.");
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Gagal membatalkan booking.";
      setCancelError(msg);
      setDialogOpen(false);
    } finally {
      setCancelling(false);
    }
  }

  if (state.status === "loading") {
    return <div className="container-page py-12 text-text-muted">Memuat booking…</div>;
  }

  if (state.status === "notfound") {
    return (
      <div className="container-page py-12">
        <div className="mx-auto max-w-lg rounded-card border border-border bg-white p-8 text-center shadow-card">
          <h1 className="text-2xl text-deep">Booking tidak ditemukan</h1>
          <p className="mt-2 text-text-muted">Booking ini tidak ada atau bukan milik Anda.</p>
          <ButtonLink href="/bookings" className="mt-6" size="sm">
            Kembali ke riwayat
          </ButtonLink>
        </div>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="container-page py-12">
        <div role="alert" className="mx-auto max-w-lg rounded-card border border-danger/20 bg-danger-bg p-6 text-danger">
          <p className="font-semibold">Gagal memuat booking.</p>
          <p className="text-sm">{state.message}</p>
        </div>
      </div>
    );
  }

  const b = state.booking;
  const canCancel = b.status === "confirmed";

  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto max-w-3xl">
        <Link href="/bookings" className="text-sm font-semibold text-primary hover:underline">
          ← Kembali ke riwayat
        </Link>

        <div className="mt-4 grid gap-6 md:grid-cols-[auto_1fr] md:items-start">
          {/* Kartu QR di tengah/tengah-kiri */}
          <div className="mx-auto md:mx-0">
            <BookingQR code={b.code} />
          </div>

          {/* Ringkasan */}
          <section aria-labelledby="detail-title" className="rounded-card border border-border bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h1 id="detail-title" className="text-2xl text-deep">
                Detail booking
              </h1>
              <StatusBadge status={b.status} />
            </div>

            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-text-muted">Dokter</dt>
                <dd className="font-semibold text-text">{b.doctor_name}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Pasien</dt>
                <dd className="font-semibold text-text">{user?.full_name}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Tanggal</dt>
                <dd className="font-semibold text-text">{formatDate(b.start_at)}</dd>
              </div>
              <div>
                <dt className="text-text-muted">Jam</dt>
                <dd className="font-semibold text-text">
                  {formatTime(b.start_at)}–{formatTime(b.end_at)} WIB
                </dd>
              </div>
              {b.complaint && (
                <div className="sm:col-span-2">
                  <dt className="text-text-muted">Keluhan</dt>
                  <dd className="font-semibold text-text">{b.complaint}</dd>
                </div>
              )}
              {b.queue_number != null && (
                <div className="sm:col-span-2">
                  <dt className="text-text-muted">Nomor antrian</dt>
                  <dd className="mt-1 inline-flex min-h-11 items-center rounded-input bg-lilac px-4 text-2xl font-semibold text-primary">
                    #{b.queue_number}
                  </dd>
                </div>
              )}
            </dl>

            {cancelError && (
              <p role="alert" className="mt-4 rounded-input bg-danger-bg px-4 py-3 text-sm text-danger">
                {cancelError}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              {canCancel && (
                <Button variant="destructive" onClick={() => setDialogOpen(true)}>
                  Batalkan booking
                </Button>
              )}
              <ButtonLink href="/doctors" variant="secondary">
                Booking lain
              </ButtonLink>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={dialogOpen}
        title="Batalkan booking?"
        description={`Booking ${b.code} pada ${formatDate(b.start_at)} pukul ${formatTime(b.start_at)} akan dibatalkan. Slot ini akan tersedia untuk orang lain.`}
        confirmLabel="Ya, batalkan"
        loading={cancelling}
        onConfirm={cancel}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
