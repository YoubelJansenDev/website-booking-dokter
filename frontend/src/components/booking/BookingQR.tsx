"use client";

import { QRCodeSVG } from "qrcode.react";
import { Check, Copy } from "lucide-react";
import { useState } from "react";

// BookingQR: menampilkan QR yang HANYA berisi kode booking (bukan data pasien).
// Ukuran 200px (mobile) / 240px (desktop), dengan margin putih agar mudah dipindai.
export function BookingQR({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard tidak tersedia (mis. HTTP non-localhost); pengguna bisa menyalin manual.
    }
  }

  return (
    <div className="flex flex-col items-center rounded-card border border-border bg-white p-6 shadow-card">
      <div className="rounded-input bg-white p-4" aria-label={`QR code untuk kode booking ${code}`}>
        <QRCodeSVG value={code} size={200} className="h-[200px] w-[200px] md:h-[240px] md:w-[240px]" />
      </div>
      <p className="mt-4 font-mono text-2xl font-semibold tracking-widest text-deep md:text-3xl">{code}</p>
      <button
        type="button"
        onClick={copy}
        className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-input px-4 text-sm font-semibold text-primary hover:bg-lilac/40"
      >
        {copied ? <Check size={18} strokeWidth={1.75} aria-hidden /> : <Copy size={18} strokeWidth={1.75} aria-hidden />}
        {copied ? "Tersalin" : "Salin kode"}
      </button>
      <p className="mt-2 text-center text-xs text-text-muted">
        Tunjukkan QR ini di resepsionis Rumah Sehat saat datang.
      </p>
    </div>
  );
}
