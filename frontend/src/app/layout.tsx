import type { Metadata } from "next";
import { Figtree, Instrument_Sans } from "next/font/google";
import "./globals.css";

import { Navbar } from "@/components/layout/Navbar";
import { ToastProvider } from "@/components/ui/Toast";
import { AuthProvider } from "@/lib/auth";

// Font dimuat lewat next/font (bukan <link>) agar self-hosted & tanpa layout shift.
const instrumentSans = Instrument_Sans({
  variable: "--font-instrument-sans",
  subsets: ["latin"],
});

const figtree = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Rumah Sehat — Booking Dokter",
    template: "%s | Rumah Sehat",
  },
  description: "Booking jadwal dokter umum di Rumah Sehat. Pilih dokter, tanggal, dan jam praktik.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className={`${instrumentSans.variable} ${figtree.variable} min-h-screen antialiased`}>
        <AuthProvider>
          <ToastProvider>
            <Navbar />
            <main className="min-h-[calc(100vh-64px)]">{children}</main>
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
