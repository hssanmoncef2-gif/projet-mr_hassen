"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, type SessionUser } from "@/lib/auth-client";
import { ApiError, apiFetch } from "@/lib/api";

/** Role-aware redirect target after staff sign-in. */
function staffDestination(user: SessionUser): string {
  const perms = user.staff?.permissions ?? [];
  if (
    perms.includes("ROLES_MANAGE") ||
    perms.includes("STAFF_MANAGE") ||
    perms.includes("SETTINGS_MANAGE")
  ) {
    return "/admin";
  }
  if (user.staff?.doctorId) return "/doctor";
  return "/staff";
}

export function StaffLoginForm() {
  const { setSession } = useAuth();
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await apiFetch<{ user: SessionUser; accessToken: string }>(
        "/api/auth/staff/login",
        { method: "POST", body: JSON.stringify({ email, password }) },
      );
      setSession(data.user, data.accessToken);
      const user = data.user;
      router.push(staffDestination(user));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401
          ? tAuth("invalidCredentials")
          : tAuth("somethingWrong"),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="staff-email">{tCommon("email")}</Label>
        <Input
          id="staff-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="staff-password">{tCommon("password")}</Label>
        <Input
          id="staff-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-[var(--status-rejected-bg)] px-3 py-2 text-sm text-[var(--status-rejected)]"
        >
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "…" : tNav("login")}
      </Button>
    </form>
  );
}