"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ApiError, api, setCsrfToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useAuth();
  const toast = useToast();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    // Validasi ringan di frontend hanya untuk kenyamanan; backend memvalidasi ulang.
    if (!email.trim() || !password) {
      setError("Email dan password wajib diisi.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post<{ csrf_token: string; user: { role: string } }>("/api/auth/login", {
        email: email.trim(),
        password,
      });
      setCsrfToken(res.csrf_token);
      await refresh();
      toast.show("success", "Berhasil masuk.");
      router.push(res.user.role === "admin" ? "/admin" : "/doctors");
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError("Tidak bisa masuk. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page flex justify-center py-12 md:py-20">
      <div className="w-full max-w-md rounded-card border border-border bg-white p-6 shadow-card md:p-8">
        <h1 className="text-[28px] text-deep md:text-[40px]">Masuk</h1>
        <p className="mt-2 text-text-muted">Masuk untuk booking dan melihat riwayat kunjungan Anda.</p>

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email" htmlFor="email" error={error ?? undefined}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              invalid={!!error}
              required
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!error}
              required
            />
          </Field>

          {error && (
            <p role="alert" className="rounded-input bg-danger-bg px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" loading={loading}>
            Masuk
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-text-muted">
          Belum punya akun?{" "}
          <Link href="/register" className="font-semibold text-primary hover:underline">
            Daftar
          </Link>
        </p>
      </div>
    </div>
  );
}
