import type { ApiErrorBody } from "@/types";

// ApiError dibawa Error bawaan + kode dari backend agar komponen bisa membedakan
// 401 (redirect login), 409 (tampilkan pesan konflik), dll.
export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// CSRF token diingat di memori setelah login/me. Tidak disimpan di localStorage
// (sesuai aturan keamanan) — cukup selama halaman hidup, di-refresh tiap load via /me.
let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export function getCsrfToken(): string | null {
  return csrfToken;
}

type Method = "GET" | "POST";

interface Options {
  body?: unknown;
  signal?: AbortSignal;
}

// request: satu-satunya jalur pemanggilan API di aplikasi ini.
// - credentials: "include" agar cookie sid terkirim (same-origin lewat rewrites Next).
// - Method selain GET wajib menyertakan X-CSRF-Token dari session.
// - Error dari backend (format {error:{code,message}}) diubah menjadi ApiError.
export async function request<T>(path: string, method: Method = "GET", opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (method !== "GET") {
    const token = getCsrfToken();
    if (token) headers["X-CSRF-Token"] = token;
  }

  let body: BodyInit | undefined;
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method,
      headers,
      body,
      credentials: "include",
      cache: "no-store",
      signal: opts.signal,
    });
  } catch (e) {
    // Jaringan gagal / dibatalkan: jangan buat error 500 palsu.
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new ApiError(0, "NETWORK_ERROR", "Tidak bisa terhubung ke server.");
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    const err = (data as ApiErrorBody | null)?.error;
    throw new ApiError(
      res.status,
      err?.code ?? "UNKNOWN",
      err?.message ?? `Terjadi kesalahan (${res.status}).`,
    );
  }

  return data as T;
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, "GET", { signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, "POST", { body }),
};
