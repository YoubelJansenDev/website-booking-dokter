"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useDeferredValue, useEffect, useState, type FormEvent } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import type { Specialty } from "@/types";

interface Props {
  specialties: Specialty[];
  initialQ: string;
  initialSpecialty: string;
}

// DoctorsClient: filter spesialis + pencarian nama. Submit mengubah query string URL,
// lalu halaman server (page.tsx) mengambil ulang data sesuai filter.
export function DoctorsClient({ specialties, initialQ, initialSpecialty }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(initialQ);
  const [specialty, setSpecialty] = useState(initialSpecialty);

  // Sinkronkan state lokal saat URL berubah (mis. tombol "Hapus filter").
  const deferredParams = useDeferredValue(searchParams);
  useEffect(() => {
    setQ(deferredParams.get("q") ?? "");
    setSpecialty(deferredParams.get("specialty") ?? "");
  }, [deferredParams]);

  function apply(nextQ: string, nextSpecialty: string) {
    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextSpecialty) params.set("specialty", nextSpecialty);
    const qs = params.toString();
    router.push(qs ? `/doctors?${qs}` : "/doctors");
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    apply(q, specialty);
  }

  function clear() {
    setQ("");
    setSpecialty("");
    router.push("/doctors");
  }

  const hasFilter = !!initialQ || !!initialSpecialty;

  return (
    <aside aria-label="Filter dokter" className="md:sticky md:top-20 md:self-start">
      <form onSubmit={submit} className="space-y-4 rounded-card border border-border bg-white p-4 shadow-card md:p-5">
        <div className="relative">
          <Search
            size={18}
            strokeWidth={1.75}
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-text-muted"
          />
          <Input
            type="search"
            aria-label="Cari nama dokter"
            placeholder="Cari nama dokter…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="pl-11"
          />
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-text">Spesialis</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => apply(q, "")}
              aria-pressed={!specialty}
              className={`min-h-11 rounded-pill border px-4 text-sm font-semibold transition ${
                !specialty ? "border-primary bg-primary text-white" : "border-border bg-white text-text hover:border-primary"
              }`}
            >
              Semua
            </button>
            {specialties.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => apply(q, String(s.id))}
                aria-pressed={specialty === String(s.id)}
                className={`min-h-11 rounded-pill border px-4 text-sm font-semibold transition ${
                  specialty === String(s.id) ? "border-primary bg-primary text-white" : "border-border bg-white text-text hover:border-primary"
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Button type="submit" size="sm" className="flex-1">
            Terapkan
          </Button>
          {hasFilter && (
            <Button type="button" size="sm" variant="ghost" onClick={clear}>
              Hapus filter
            </Button>
          )}
        </div>
      </form>
    </aside>
  );
}
