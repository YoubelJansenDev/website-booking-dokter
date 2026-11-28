"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, formatTime } from "@/lib/date";
import type { AdminBooking } from "@/types";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";

type Result =
  | { kind: "idle" }
  | { kind: "success"; booking: AdminBooking }
  | { kind: "error"; message: string };

// VerifyPage: admin memasukkan kode booking → verifikasi → tampil nomor antrian.
export default function VerifyPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [code, setCode] = useState("");
  const [result, setResult] = useState<Result>({ kind: "idle" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) router.push("/login?next=/admin/verify");
    else if (user.role !== "admin") router.push("/doctors");
  }, [user, authLoading, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = code.trim();
    if (!c) {
      setResult({ kind: "error", message: "Masukkan kode booking terlebih dahulu." });
      return;
    }
    setSubmitting(true);
    try {
      const b = await api.post<AdminBooking>("/api/admin/bookings/verify", { code: c });
      setResult({ kind: "success", booking: b });
      setCode("");
    } catch (err) {
      setResult({ kind: "error", message: err instanceof ApiError ? err.message : "Verifikasi gagal." });
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || !user || user.role !== "admin") {
    return <div className="container-page py-12 text-text-muted">Memuat…</div>;
  }

  return (
    <div className="container-page py-8 md:py-12">
      <Link href="/admin" className="text-sm font-semibold text-primary hover:underline">
        ← Kembali ke dashboard
      </Link>

      <div className="mx-auto mt-4 max-w-2xl">
        <h1 className="text-[28px] text-deep md:text-[40px]">Verifikasi booking</h1>
        <p className="mt-2 text-text-muted">
          Masukkan kode dari QR yang ditunjukkan pasien (contoh: BK-7F3K9Q).
        </p>

        <form onSubmit={submit} className="mt-6 space-y-4 rounded-card border border-border bg-white p-5 shadow-card md:p-6">
          <Field label="Kode booking" htmlFor="code">
            <Input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="BK-XXXXXX"
              autoComplete="off"
              autoCapitalize="characters"
              className="font-mono text-lg tracking-widest"
            />
          </Field>
          <Button type="submit" className="w-full" loading={submitting}>
            Verifikasi
          </Button>
        </form>

        <div className="mt-6" aria-live="polite">
          {result.kind === "error" && (
            <div role="alert" className="flex items-start gap-3 rounded-card border border-danger/20 bg-danger-bg p-5 text-danger">
              <TriangleAlert size={24} strokeWidth={1.75} className="mt-0.5 shrink-0" aria-hidden />
              <div>
                <p className="font-semibold">Verifikasi gagal</p>
                <p className="text-sm">{result.message}</p>
              </div>
            </div>
          )}

          {result.kind === "success" && (
            <div className="rounded-card border border-success/20 bg-success-bg p-5 md:p-6">
              <div className="flex items-center gap-3 text-success">
                <CircleCheck size={28} strokeWidth={1.75} aria-hidden />
                <p className="font-semibold">Berhasil diverifikasi</p>
              </div>

              <div className="mt-5 flex items-center gap-5 rounded-input bg-white p-4">
                <div className="flex h-16 min-w-16 items-center justify-center rounded-input bg-lilac text-primary">
                  <span className="text-3xl font-semibold">#{result.booking.queue_number}</span>
                </div>
                <div>
                  <p className="text-sm text-text-muted">Nomor antrian</p>
                  <p className="font-semibold text-deep">{result.booking.patient_name}</p>
                  <p className="text-sm text-text-muted">{result.booking.doctor_name}</p>
                </div>
              </div>

              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-text-muted">Kode</dt>
                  <dd className="font-mono font-semibold text-text">{result.booking.code}</dd>
                </div>
                <div>
                  <dt className="text-text-muted">Jadwal</dt>
                  <dd className="font-semibold text-text">
                    {formatDate(result.booking.start_at)}, {formatTime(result.booking.start_at)} WIB
                  </dd>
                </div>
                <div>
                  <dt className="text-text-muted">Status</dt>
                  <dd className="mt-1">
                    <StatusBadge status={result.booking.status} />
                  </dd>
                </div>
                {result.booking.complaint && (
                  <div>
                    <dt className="text-text-muted">Keluhan</dt>
                    <dd className="font-semibold text-text">{result.booking.complaint}</dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
