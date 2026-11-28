import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { Doctor, DoctorList, Specialty } from "@/types";
import { ButtonLink } from "@/components/ui/Button";
import { SpecialtyBadge } from "@/components/ui/Badge";
import { DoctorsClient } from "./DoctorsClient";

// Halaman daftar dokter: filter spesialis + pencarian nama.
// Data diambil di server (fetch internal relatif tidak bisa, jadi pakai URL backend langsung).
export const dynamic = "force-dynamic";

interface Props {
  searchParams: Promise<{ q?: string; specialty?: string }>;
}

  async function fetchJson<T>(path: string): Promise<T> {
  const base = process.env.BACKEND_URL ?? "http://localhost:8080";
  const res = await fetch(`${base}${path}`, { cache: "no-store" });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new ApiError(res.status, "UPSTREAM", body?.error?.message ?? "Gagal memuat data.");
  }
  return (await res.json()) as T;
}

export default async function DoctorsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const specialty = sp.specialty ?? "";

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (specialty) params.set("specialty", specialty);

  let specialties: Specialty[] = [];
  let list: DoctorList | null = null;
  let errorMessage: string | null = null;

  try {
    // Paralel: spesialis untuk filter dan daftar dokter.
    const [spRes, listRes] = await Promise.all([
      fetchJson<{ items: Specialty[] }>("/api/specialties"),
      fetchJson<DoctorList>(`/api/doctors?${params.toString()}`),
    ]);
    specialties = spRes.items;
    list = listRes;
  } catch (e) {
    errorMessage = e instanceof Error ? e.message : "Gagal memuat dokter.";
  }

  return (
    <div className="container-page py-8 md:py-12">
      <header className="max-w-2xl">
        <h1 className="text-[28px] text-deep md:text-[40px]">Dokter Rumah Sehat</h1>
        <p className="mt-2 text-text-muted">
          Semua dokter umum kami. Pilih dokter untuk melihat jadwal praktik yang tersedia.
        </p>
      </header>

      <div className="mt-8 grid gap-8 md:grid-cols-[260px_1fr]">
        {/* Filter: di atas (mobile) / sisi kiri (desktop). Suspense wajib karena DoctorsClient memakai useSearchParams. */}
        <Suspense fallback={<div className="rounded-card border border-border bg-white p-4 text-text-muted shadow-card">Memuat filter…</div>}>
          <DoctorsClient specialties={specialties} initialQ={q} initialSpecialty={specialty} />
        </Suspense>

        <section aria-label="Daftar dokter" aria-busy={!list && !errorMessage}>
          {errorMessage ? (
            <div className="rounded-card border border-danger/20 bg-danger-bg p-6 text-danger" role="alert">
              <p className="font-semibold">Gagal memuat daftar dokter.</p>
              <p className="text-sm">{errorMessage}</p>
            </div>
          ) : !list ? (
            <p className="text-text-muted">Memuat…</p>
          ) : list.items.length === 0 ? (
            <div className="rounded-card border border-border bg-white p-8 text-center shadow-card">
              <p className="font-semibold text-deep">Tidak ada dokter yang cocok.</p>
              <p className="mt-1 text-sm text-text-muted">Coba ubah kata pencarian atau filter spesialis.</p>
            </div>
          ) : (
            <>
              <p className="mb-4 text-sm text-text-muted">
                {list.total} dokter ditemukan
                {q ? <> untuk “<span className="text-text">{q}</span>”</> : null}
              </p>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {list.items.map((d: Doctor) => (
                  <li key={d.id} className="flex flex-col rounded-card border border-border bg-white p-5 shadow-card">
                    <div className="flex items-center gap-4">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-lilac text-primary">
                        <UserRound size={28} strokeWidth={1.75} aria-hidden />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate text-xl text-deep">{d.name}</h2>
                        <div className="mt-1">
                          <SpecialtyBadge>{d.specialty_name}</SpecialtyBadge>
                        </div>
                      </div>
                    </div>
                    {d.bio && <p className="mt-4 line-clamp-3 text-sm text-text-muted">{d.bio}</p>}
                    <div className="mt-auto pt-5">
                      <ButtonLink href={`/doctors/${d.id}`} variant="secondary" size="sm" className="w-full">
                        Lihat jadwal
                      </ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
