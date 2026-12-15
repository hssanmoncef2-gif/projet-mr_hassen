"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ACCESS_TOKEN_KEY } from "@/i18n/config";
import { ApiError, apiFetch } from "@/lib/api";

export interface SessionUser {
  id: string;
  type: "PATIENT" | "STAFF";
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  language: string;
  staff?: {
    roleId: string;
    roleName: string;
    permissions: string[];
    doctorId?: string | null;
  };
}

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  setSession: (user: SessionUser, accessToken: string) => void;
  logout: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore session on mount: access token from storage, else try the
  // httpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
      try {
        if (token) {
          const data = await apiFetch<{ user: SessionUser }>(
            "/api/auth/me",
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!cancelled) setUser(data.user);
        } else {
          const data = await apiFetch<{
            user: SessionUser;
            accessToken: string;
          }>("/api/auth/refresh", { method: "POST" });
          if (!cancelled) {
            window.localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
            setUser(data.user);
          }
        }
      } catch {
        window.localStorage.removeItem(ACCESS_TOKEN_KEY);
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const setSession = useCallback((nextUser: SessionUser, accessToken: string) => {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(async () => {
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    try {
      if (token) {
        await apiFetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      /* best effort */
    }
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission: string) => user?.staff?.permissions.includes(permission) ?? false,
    [user],
  );

  const value = useMemo(
    () => ({ user, loading, setSession, logout, hasPermission }),
    [user, loading, setSession, logout, hasPermission],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

/** Authorization header for staff/patient API calls (access token in storage). */
export function authHeaders(): Record<string, string> {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem(ACCESS_TOKEN_KEY)
      : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** POST helper that stores a session from { user, accessToken } responses. */
export async function postAndStoreSession(
  path: string,
  body: unknown,
): Promise<SessionUser> {
  const data = await apiFetch<{ user: SessionUser; accessToken: string }>(
    path,
    { method: "POST", body: JSON.stringify(body) },
  );
  window.localStorage.setItem(ACCESS_TOKEN_KEY, data.accessToken);
  return data.user;
}

export { ApiError };