"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";

export function ResetForm() {
  const tAuth = useTranslations("auth");
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError(tAuth("passwordsMismatch"));
      return;
    }
    if (password.length < 10) {
      setError(tAuth("passwordMin"));
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      router.push("/login");
      router.refresh();
    } catch {
      setError(tAuth("somethingWrong"));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <p className="rounded-lg bg-[var(--status-rejected-bg)] px-4 py-3 text-sm text-[var(--status-rejected)]">
        {tAuth("somethingWrong")}
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="reset-password">{tAuth("newPassword")}</Label>
        <Input
          id="reset-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          minLength={10}
          required
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="reset-confirm">{tAuth("confirmPassword")}</Label>
        <Input
          id="reset-confirm"
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          minLength={10}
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
        {busy ? "…" : tAuth("resetPassword")}
      </Button>
    </form>
  );
}