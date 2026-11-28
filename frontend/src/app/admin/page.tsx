"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatTime, todayJakarta } from "@/lib/date";
import type { AdminBooking } from "@/types";
import { StatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; items: AdminBooking[] }
  | { status: "error"; message: string };

// AdminPage: daftar booking per tanggal. Admin input tanggal → tabel booking.
export default function AdminPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [date, setDate] = useState(todayJakarta());
  const [state, setState] = useState<State>({ status: "idle" });

  // Hanya admin yang boleh masuk; selain itu redirect.
  useEffect(() => {
    if (authLoading) return;
    if (!user) router.push("/login?next=/admin");
    else if (user.role !== "admin") router.push("/doctors");
  }, [user, authLoading, router]);

  async function load(d: string) {
    setState({ status: "loading" });
    try {
      const res = await api.get<{ items: AdminBooking[] }>(`/api/admin/bookings?date=${d}`);
      setState({ status: "loaded", items: res.items });
    } catch (e) {
      setState({ status: "error", message: e instanceof ApiError ? e.message : "Gagal memuat booking." });
    }
  }

  useEffect(() => {
    if (user?.role === "admin") void load(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  function submit(e: FormEvent) {
    e.preventDefault();
    void load(date);
  }

  if (authLoading || !user || user.role !== "admin") {
    return <div className="container-page py-12 text-text-muted">Memuat…</div>;
  }

  return (
    <div className="container-page py-8 md:py-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-[28px] text-deep md:text-[40px]">Dashboard Admin</h1>
          <p className="mt-2 text-text-muted">Daftar booking per tanggal.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => router.push("/admin/verify")}>
          Verifikasi kode booking
        </Button>
      </div>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-2 rounded-card border border-border bg-white p-4 shadow-card sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="date" className="mb-1 block text-sm font-semibold text-text">
            Tanggal
          </label>
          <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <Button type="submit" size="sm" loading={state.status === "loading"}>
          Tampilkan
        </Button>
      </form>

      <div className="mt-6">
        {state.status === "loading" && <p className="text-text-muted">Memuat booking…</p>}

        {state.status === "error" && (
          <div role="alert" className="rounded-card border border-danger/20 bg-danger-bg p-6 text-danger">
            <p className="font-semibold">Gagal memuat booking.</p>
            <p className="text-sm">{state.message}</p>
          </div>
        )}

        {state.status === "loaded" && state.items.length === 0 && (
          <div className="rounded-card border border-border bg-white p-8 text-center shadow-card">
            <p className="font-semibold text-deep">Belum ada booking pada tanggal ini.</p>
          </div>
        )}

        {state.status === "loaded" && state.items.length > 0 && (
          <div className="overflow-x-auto rounded-card border border-border bg-white shadow-card">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface text-xs uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Jam</th>
                  <th className="px-4 py-3 font-semibold">Pasien</th>
                  <th className="px-4 py-3 font-semibold">Dokter</th>
                  <th className="px-4 py-3 font-semibold">Kode</th>
                  <th className="px-4 py-3 font-semibold">Antrian</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.items.map((b) => (
                  <tr key={b.id}>
                    <td className="whitespace-nowrap px-4 py-3">{formatTime(b.start_at)}</td>
                    <td className="px-4 py-3 font-semibold text-text">{b.patient_name}</td>
                    <td className="px-4 py-3">{b.doctor_name}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{b.code}</td>
                    <td className="px-4 py-3">{b.queue_number != null ? `#${b.queue_number}` : "—"}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
