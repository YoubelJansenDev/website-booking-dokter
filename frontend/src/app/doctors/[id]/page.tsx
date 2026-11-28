import { notFound } from "next/navigation";
import { UserRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Doctor } from "@/types";
import { SpecialtyBadge } from "@/components/ui/Badge";
import { DoctorBooking } from "./DoctorBooking";

export const dynamic = "force-dynamic";

// Halaman detail dokter: profil di kiri, pemilih tanggal & slot di kanan (desktop).
export default async function DoctorDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const base = process.env.BACKEND_URL ?? "http://localhost:8080";

  let doctor: Doctor;
  try {
    const res = await fetch(`${base}/api/doctors/${id}`, { cache: "no-store" });
    if (res.status === 404) notFound();
    if (!res.ok) throw new ApiError(res.status, "UPSTREAM", "Gagal memuat dokter.");
    doctor = (await res.json()) as Doctor;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new Error("Gagal memuat dokter.");
  }

  return (
    <div className="container-page py-8 md:py-12">
      <div className="grid gap-8 md:grid-cols-[1fr_1.2fr]">
        {/* Profil */}
        <section aria-labelledby="doctor-name" className="rounded-card border border-border bg-white p-6 shadow-card md:sticky md:top-20 md:self-start">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-lilac text-primary">
              <UserRound size={40} strokeWidth={1.75} aria-hidden />
            </div>
            <div>
              <h1 id="doctor-name" className="text-2xl text-deep md:text-[28px]">
                {doctor.name}
              </h1>
              <div className="mt-1">
                <SpecialtyBadge>{doctor.specialty_name}</SpecialtyBadge>
              </div>
            </div>
          </div>
          {doctor.bio && <p className="mt-5 text-text-muted">{doctor.bio}</p>}
          <div className="mt-5 rounded-input bg-surface p-4 text-sm">
            <p className="font-semibold text-text">Jam praktik</p>
            <p className="mt-1 text-text-muted">Setiap hari • 09.00–12.00 & 13.00–16.00 WIB</p>
            <p className="mt-1 text-text-muted">Durasi konsultasi 30 menit</p>
          </div>
        </section>

        {/* Pemilih tanggal & slot */}
        <DoctorBooking doctorId={doctor.id} doctorName={doctor.name} />
      </div>
    </div>
  );
}
