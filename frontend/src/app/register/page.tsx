"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ApiError, api, setCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

interface FormErrors {
  full_name?: string;
  email?: string;
  phone?: string;
  password?: string;
}

export default function RegisterPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const toast = useToast();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Validasi ringan untuk UX; backend tetap memvalidasi semua input.
  function validate(): FormErrors {
    const e: FormErrors = {};
    if (fullName.trim().length < 2) e.full_name = "Nama minimal 2 karakter.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = "Format email tidak valid.";
    if (phone.trim() && !/^\+?[0-9]{8,15}$/.test(phone.trim())) e.phone = "Nomor telepon tidak valid.";
    if (password.length < 8) e.password = "Password minimal 8 karakter.";
    else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) e.password = "Password harus mengandung huruf dan angka.";
    else if (password !== confirm) e.password = "Konfirmasi password tidak sama.";
    return e;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    try {
      const res = await api.post<{ csrf_token: string }>("/api/auth/register", {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      setCsrfToken(res.csrf_token);
      await refresh();
      toast.show("success", "Akun berhasil dibuat. Selamat datang!");
      router.push("/doctors");
    } catch (err) {
      if (err instanceof ApiError) {
        // Error dari backend (mis. email sudah terdaftar) ditampilkan di atas tombol.
        setFormError(err.message);
        if (err.code === "VALIDATION_ERROR" && err.message.toLowerCase().includes("email")) {
          setErrors((p) => ({ ...p, email: err.message }));
        }
      } else {
        setFormError("Tidak bisa mendaftar. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page flex justify-center py-12 md:py-20">
      <div className="w-full max-w-md rounded-card border border-border bg-white p-6 shadow-card md:p-8">
        <h1 className="text-[28px] text-deep md:text-[40px]">Daftar</h1>
        <p className="mt-2 text-text-muted">Buat akun untuk mulai booking dokter di Rumah Sehat.</p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Nama lengkap" htmlFor="full_name" error={errors.full_name}>
            <Input
              id="full_name"
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              invalid={!!errors.full_name}
              required
            />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              invalid={!!errors.email}
              required
            />
          </Field>
          <Field label="No. telepon (opsional)" htmlFor="phone" error={errors.phone}>
            <Input
              id="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="08xxxxxxxxxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              invalid={!!errors.phone}
            />
          </Field>
          <Field
            label="Password"
            htmlFor="password"
            error={errors.password}
            hint="Minimal 8 karakter, mengandung huruf dan angka."
          >
            <Input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!errors.password}
              required
            />
          </Field>
          <Field label="Konfirmasi password" htmlFor="confirm">
            <Input
              id="confirm"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              invalid={!!errors.password}
              required
            />
          </Field>

          {formError && (
            <p role="alert" className="rounded-input bg-danger-bg px-4 py-3 text-sm text-danger">
              {formError}
            </p>
          )}

          <Button type="submit" className="w-full" loading={loading}>
            Daftar
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Sudah punya akun?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">
            Masuk
          </Link>
        </p>
      </div>
    </div>
  );
}
