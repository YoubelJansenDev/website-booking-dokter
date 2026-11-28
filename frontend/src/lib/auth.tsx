"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api, setCsrfToken } from "@/lib/api";
import type { User } from "@/types";

interface AuthState {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// AuthProvider: memuat user saat ini dari /api/auth/me saat halaman pertama dibuka.
// Perlindungan di frontend hanya kenyamanan; backend tetap memvalidasi setiap request.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ user: User; csrf_token: string }>("/api/auth/me");
      setUser(res.user);
      setCsrfToken(res.csrf_token);
    } catch (e) {
      // 401 = belum login (normal). Error lain tetap dianggap belum login.
      setUser(null);
      setCsrfToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // Session mungkin sudah tidak valid; tetap bersihkan state lokal.
    }
    setUser(null);
    setCsrfToken(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
