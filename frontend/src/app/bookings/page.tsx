"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateShort, formatTime } from "@/lib/date";
import type { Booking } from "@/types";
import { StatusBadge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";

type State =
  | { status: "loading" }
  | { status: "loaded"; items: Booking[] }
  | { status: "error"; message: string };

export default function BookingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login?next=/bookings");
      return;
    }
    const ctrl = new AbortController();
    api
      .get<{ items: Booking[] }>("/api/bookings", ctrl.signal)
      .then((res) => setState({ status: "loaded", items: res.items }))
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setState({ status: "error", message: e instanceof ApiError ? e.message : "Gagal memuat booking." });
      });
    return () => ctrl.abort();
  }, [user, authLoading, router]);

  return (
    <div className="container-page py-8 md:py-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[28px] text-deep md:text-[40px]">Booking Saya</h1>
          <p className="mt-2 text-text-muted">Riwayat dan status booking Anda di Rumah Sehat.</p>
        </div>
        <ButtonLink href="/doctors" variant="secondary" size="sm">
          Booking baru
        </ButtonLink>
      </div>

      <div className="mt-8">
        {state.status === "loading" && <p className="text-text-muted">Memuat booking…</p>}

        {state.status === "error" && (
          <div role="alert" className="rounded-card border border-danger/20 bg-danger-bg p-6 text-danger">
            <p className="font-semibold">Gagal memuat booking.</p>
            <p className="text-sm">{state.message}</p>
          </div>
        )}

        {state.status === "loaded" && state.items.length === 0 && (
          <div className="rounded-card border border-border bg-white p-8 text-center shadow-card">
            <p className="font-semibold text-deep">Belum ada booking.</p>
            <p className="mt-1 text-sm text-text-muted">Mulai dengan memilih dokter dan jam praktik.</p>
            <div className="mt-5">
              <ButtonLink href="/doctors" size="sm">
                Cari dokter
              </ButtonLink>
            </div>
          </div>
        )}

        {state.status === "loaded" && state.items.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2">
            {state.items.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/bookings/${b.id}`}
                  className="flex h-full flex-col rounded-card border border-border bg-white p-5 shadow-card transition hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-deep">{b.doctor_name}</p>
                      <p className="mt-1 text-sm text-text-muted">
                        {formatDateShort(b.start_at)} • {formatTime(b.start_at)}–{formatTime(b.end_at)} WIB
                      </p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-sm">
                    <span className="font-mono text-text-muted">{b.code}</span>
                    {b.queue_number != null && (
                      <span className="font-semibold text-deep">Antrian #{b.queue_number}</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
