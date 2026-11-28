"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { CalendarCheck, Cross, Search, Stethoscope, UserRound } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

// SearchBar: bar pencarian dokter di beranda; diteruskan ke /doctors?q=
function SearchBar() {
  const router = useRouter();
  const [q, setQ] = useState("");

  function submit(e: FormEvent) {
    e.preventDefault();
    router.push(`/doctors?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <form onSubmit={submit} role="search" className="flex w-full gap-2">
      <div className="relative flex-1">
        <Search
          size={20}
          strokeWidth={1.75}
          aria-hidden
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
        />
        <Input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari nama dokter…"
          aria-label="Cari dokter"
          className="pl-11"
        />
      </div>
      <Button type="submit">Cari</Button>
    </form>
  );
}

const steps = [
  {
    icon: UserRound,
    title: "1. Pilih dokter",
    text: "Lihat daftar dokter umum Rumah Sehat dan pilih yang paling sesuai.",
  },
  {
    icon: CalendarCheck,
    title: "2. Pilih tanggal & jam",
    text: "Pilih hari dan jam praktik yang masih tersedia. Tanpa antre menelefon.",
  },
  {
    icon: Stethoscope,
    title: "3. Tunjukkan QR di klinik",
    text: "Datang sesuai jadwal, tunjukkan kode booking, dan dapatkan nomor antrian.",
  },
];

export default function HomePage() {
  return (
    <>
      {/* Hero: dua kolom di desktop, ditumpuk di mobile */}
      <section className="bg-surface">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-2 md:py-24">
          <div className="space-y-6">
            <h1 className="text-4xl leading-tight text-deep md:text-5xl lg:text-[56px]">
              Booking dokter umum <span className="text-primary">tanpa ribet</span>.
            </h1>
            <p className="max-w-lg text-lg text-text-muted">
              Pilih dokter, pilih jam, dapatkan QR. Datang sesuai jadwal dan langsung dilayani di Rumah Sehat.
            </p>
            <SearchBar />
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/doctors" variant="secondary">
                Lihat semua dokter
              </ButtonLink>
            </div>
          </div>

          {/* Ilustrasi sederhana dari bentuk (tanpa gambar eksternal) */}
          <div className="relative mx-auto w-full max-w-md" aria-hidden>
            <div className="rounded-card bg-white p-6 shadow-card">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-lilac text-primary">
                  <UserRound size={32} strokeWidth={1.75} />
                </div>
                <div className="flex-1">
                  <div className="h-4 w-40 rounded bg-lilac" />
                  <div className="mt-2 h-3 w-24 rounded bg-surface" />
                </div>
              </div>
              <div className="mt-6 grid grid-cols-5 gap-2">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className={`h-11 rounded-input ${i === 3 ? "bg-primary" : "border border-border"}`} />
                ))}
              </div>
              <div className="mt-6 flex items-center justify-between rounded-input bg-surface p-4">
                <div>
                  <div className="h-3 w-20 rounded bg-border" />
                  <div className="mt-2 h-5 w-28 rounded bg-deep/80" />
                </div>
                <div className="grid grid-cols-4 gap-0.5">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <span key={i} className={`h-2 w-2 ${i % 3 === 0 ? "bg-deep" : "bg-transparent"}`} />
                  ))}
                </div>
              </div>
            </div>
            <div className="absolute -bottom-4 -left-4 -z-10 h-full w-full rounded-card bg-lilac/60" />
          </div>
        </div>
      </section>

      {/* Cara kerja: 3 langkah dalam kartu */}
      <section className="container-page py-14 md:py-20">
        <h2 className="text-center text-2xl text-deep md:text-[28px]">Cara kerja</h2>
        <p className="mx-auto mt-2 max-w-md text-center text-text-muted">
          Tiga langkah singkat dari memilih dokter sampai dilayani.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3 md:gap-6">
          {steps.map((s) => (
            <div key={s.title} className="rounded-card border border-border bg-white p-6 shadow-card">
              <div className="flex h-12 w-12 items-center justify-center rounded-input bg-lilac text-primary">
                <s.icon size={24} strokeWidth={1.75} aria-hidden />
              </div>
              <h3 className="mt-4 text-xl text-deep">{s.title}</h3>
              <p className="mt-2 text-text-muted">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer deep-indigo */}
      <footer className="bg-deep text-white">
        <div className="container-page flex flex-col items-center justify-between gap-4 py-8 text-sm text-white/80 md:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded bg-primary">
              <Cross size={16} strokeWidth={1.75} aria-hidden />
            </span>
            <span className="font-display text-base font-semibold text-white">Rumah Sehat</span>
          </div>
          <p>© {new Date().getFullYear()} Rumah Sehat. Website booking dokter umum.</p>
        </div>
      </footer>
    </>
  );
}
