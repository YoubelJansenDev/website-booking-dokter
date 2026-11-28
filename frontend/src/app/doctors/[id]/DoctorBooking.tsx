"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { nextDays, todayJakarta, formatTime, type DayOption } from "@/lib/date";
import type { Slot } from "@/types";
import { Button, ButtonLink } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth";

interface Props {
  doctorId: string;
  doctorName: string;
}

type SlotsState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; items: Slot[] }
  | { status: "error"; message: string };

// DoctorBooking: pilih tanggal (7 hari ke depan) → lihat slot tersedia → lanjut ke konfirmasi.
// Slot yang sudah lewat/dibooking tidak dikirim backend, jadi hanya yang tersedia yang tampil.
export function DoctorBooking({ doctorId, doctorName }: Props) {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const days = nextDays(7);
  const [selectedDay, setSelectedDay] = useState(days[0]?.iso ?? todayJakarta());
  const [slots, setSlots] = useState<SlotsState>({ status: "idle" });
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

  useEffect(() => {
    if (!selectedDay) return;
    const ctrl = new AbortController();
    setSlots({ status: "loading" });
    setSelectedSlot(null);

    api
      .get<{ items: Slot[] }>(`/api/doctors/${doctorId}/slots?date=${selectedDay}`, ctrl.signal)
      .then((res) => setSlots({ status: "loaded", items: res.items }))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setSlots({ status: "error", message: e instanceof ApiError ? e.message : "Gagal memuat slot." });
      });

    return () => ctrl.abort();
  }, [doctorId, selectedDay]);

  function chooseDay(d: DayOption) {
    setSelectedDay(d.iso);
  }

  function chooseSlot(s: Slot) {
    // Belum login: simpan pilihan di URL agar kembali ke sini setelah login.
    if (!user && !authLoading) {
      router.push(`/login?next=/doctors/${doctorId}`);
      return;
    }
    setSelectedSlot(s);
  }

  const confirmHref = selectedSlot
    ? `/booking/confirm?doctor=${encodeURIComponent(doctorId)}&slot=${selectedSlot.id}`
    : null;

  return (
    <section aria-label="Pilih tanggal dan jam" className="space-y-6">
      <div>
        <h2 className="text-xl text-deep md:text-2xl">1. Pilih tanggal</h2>
        {/* Baris horizontal yang bisa digeser (7 hari) */}
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:px-0" role="tablist" aria-label="Tanggal">
          {days.map((d) => {
            const active = d.iso === selectedDay;
            return (
              <button
                key={d.iso}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => chooseDay(d)}
                className={`flex min-h-[72px] w-16 shrink-0 flex-col items-center justify-center rounded-input border text-center transition ${
                  active ? "border-primary bg-primary text-white" : "border-border bg-white text-text hover:border-primary"
                }`}
              >
                <span className={`text-xs font-semibold ${active ? "text-white/80" : "text-text-muted"}`}>{d.weekday}</span>
                <span className="text-xl font-semibold">{d.day}</span>
                <span className={`text-xs ${active ? "text-white/80" : "text-text-muted"}`}>{d.month}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <h2 className="text-xl text-deep md:text-2xl">2. Pilih jam</h2>
        <div className="mt-3 min-h-28">
          {slots.status === "loading" || slots.status === "idle" ? (
            <p className="py-6 text-text-muted" aria-live="polite">
              Memuat jam tersedia…
            </p>
          ) : slots.status === "error" ? (
            <div role="alert" className="rounded-input border border-danger/20 bg-danger-bg p-4 text-sm text-danger">
              {slots.message}
            </div>
          ) : slots.items.length === 0 ? (
            <div className="rounded-input border border-border bg-surface p-6 text-center">
              <p className="font-semibold text-deep">Tidak ada jam tersedia</p>
              <p className="mt-1 text-sm text-text-muted">Semua slot pada tanggal ini sudah terisi atau sudah lewat. Coba tanggal lain.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5" role="group" aria-label="Jam tersedia">
              {slots.items.map((s) => {
                const active = selectedSlot?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseSlot(s)}
                    className={`h-11 rounded-input border text-sm font-semibold transition ${
                      active ? "border-primary bg-primary text-white" : "border-primary/40 bg-white text-primary hover:bg-lilac/40"
                    }`}
                  >
                    {formatTime(s.start_at)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-card border border-border bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm">
          <p className="font-semibold text-deep">{doctorName}</p>
          <p className="text-text-muted">
            {selectedSlot
              ? `${days.find((d) => d.iso === selectedDay)?.weekday ?? ""}, ${selectedSlot ? formatTime(selectedSlot.start_at) : ""} WIB`
              : "Pilih tanggal dan jam untuk melanjutkan."}
          </p>
        </div>
        {confirmHref ? (
          <ButtonLink href={confirmHref}>Lanjutkan</ButtonLink>
        ) : (
          <Button disabled>Lanjutkan</Button>
        )}
      </div>
    </section>
  );
}
