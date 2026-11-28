"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface Props {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

// ConfirmDialog: dialog konfirmasi (wajib untuk pembatalan booking).
// Menggunakan <dialog> asli agar fokus terkunci dan bisa ditutup dengan Esc.
export function ConfirmDialog({ open, title, description, confirmLabel, loading, onConfirm, onClose }: Props) {
  const [ref, setRef] = useState<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!ref) return;
    if (open && !ref.open) ref.showModal();
    else if (!open && ref.open) ref.close();
  }, [open, ref]);

  return (
    <dialog
      ref={setRef}
      onClose={onClose}
      onCancel={onClose}
      className="w-[calc(100%-32px)] max-w-md rounded-modal border border-border bg-white p-0 text-text shadow-card backdrop:bg-deep/50"
    >
      <div className="p-6 md:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-xl text-deep">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-input text-text-muted hover:bg-surface"
          >
            <X size={20} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
        <p className="mt-3 text-text-muted">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button variant="destructive" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
