"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Cross, Menu, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button, ButtonLink } from "@/components/ui/Button";

// NavLink: item menu dengan state aktif (teks biru + garis bawah 2px).
function NavLink({ href, children, onClick }: { href: string; children: React.ReactNode; onClick?: () => void }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(href + "/");
  return (
    <Link
      href={href}
      onClick={onClick}
      className={`relative inline-flex h-16 items-center px-3 text-[15px] font-semibold transition hover:text-primary ${
        active ? "text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-primary" : "text-text"
      }`}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}

// Logo: teks brand + ikon salib sederhana biru (design_system.md bagian 7).
function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-deep" aria-label="Rumah Sehat — beranda">
      <span className="flex h-9 w-9 items-center justify-center rounded-card bg-primary text-white">
        <Cross size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <span className="font-display text-xl font-semibold">Rumah Sehat</span>
    </Link>
  );
}

export function Navbar() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Menu admin hanya untuk role admin; menu pasien hanya untuk pasien.
  const isAdmin = user?.role === "admin";

  async function handleLogout() {
    setOpen(false);
    await logout();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white">
      <nav className="container-page flex h-16 items-center justify-between" aria-label="Navigasi utama">
        <Logo />

        {/* Desktop */}
        <div className="hidden items-center gap-2 md:flex">
          <NavLink href="/doctors">Dokter</NavLink>
          {!loading && user && !isAdmin && <NavLink href="/bookings">Booking Saya</NavLink>}
          {isAdmin && <NavLink href="/admin">Admin</NavLink>}

          {!loading && !user && (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Masuk
              </ButtonLink>
              <ButtonLink href="/register" size="sm">
                Daftar
              </ButtonLink>
            </>
          )}
          {user && (
            <Button variant="secondary" size="sm" onClick={handleLogout} className="ml-2">
              Keluar
            </Button>
          )}
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-input text-deep md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Tutup menu" : "Buka menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={24} strokeWidth={1.75} aria-hidden /> : <Menu size={24} strokeWidth={1.75} aria-hidden />}
        </button>
      </nav>

      {/* Mobile menu */}
      {open && (
        <div id="mobile-menu" className="border-t border-border bg-white md:hidden">
          <div className="container-page flex flex-col gap-1 py-3">
            <Link href="/doctors" onClick={() => setOpen(false)} className="rounded-input px-3 py-3 font-semibold text-text hover:bg-surface">
              Dokter
            </Link>
            {user && !isAdmin && (
              <Link href="/bookings" onClick={() => setOpen(false)} className="rounded-input px-3 py-3 font-semibold text-text hover:bg-surface">
                Booking Saya
              </Link>
            )}
            {isAdmin && (
              <Link href="/admin" onClick={() => setOpen(false)} className="rounded-input px-3 py-3 font-semibold text-text hover:bg-surface">
                Admin
              </Link>
            )}
            {!user && !loading && (
              <div className="mt-2 flex gap-2">
                <ButtonLink href="/login" variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
                  Masuk
                </ButtonLink>
                <ButtonLink href="/register" className="flex-1" onClick={() => setOpen(false)}>
                  Daftar
                </ButtonLink>
              </div>
            )}
            {user && (
              <Button variant="secondary" className="mt-2" onClick={handleLogout}>
                Keluar
              </Button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
