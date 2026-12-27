"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, type SessionUser } from "@/lib/auth-client";
import { ApiError, apiFetch } from "@/lib/api";

export function RegisterForm() {
  const { setSession } = useAuth();
  const tAuth = useTranslations("auth");
  const tCommon = useTranslations("common");
  const tBooking = useTranslations("booking");
  const router = useRouter();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    password: "",
    confirm: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (v: string) =>
    setForm((f) => ({ ...f, [key]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) {
      setError(tAuth("passwordsMismatch"));
      return;
    }
    if (form.password.length < 10) {
      setError(tAuth("passwordMin"));
      return;
    }
    setBusy(true);
    try {
      const data = await apiFetch<{ user: SessionUser; accessToken: string }>(
        "/api/auth/patient/register",
        {
          method: "POST",
          body: JSON.stringify({
            firstName: form.firstName,
            lastName: form.lastName,
            email: form.email.toLowerCase() + "@carevia.com",
            ...(form.phone ? { phone: form.phone } : {}),
            ...(form.dateOfBirth ? { dateOfBirth: form.dateOfBirth } : {}),
            password: form.password,
          }),
        },
      );
      setSession(data.user, data.accessToken);
      router.push("/appointments");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409
          ? tAuth("usernameTaken")
          : tAuth("somethingWrong"),
      );
    } finally {
      setBusy(false);
    }
  }

  const fields: Array<{
    key: keyof typeof form;
    label: string;
    type: string;
    autoComplete?: string;
    optional?: boolean;
  }> = [
    { key: "firstName", label: tCommon("firstName"), type: "text", autoComplete: "given-name" },
    { key: "lastName", label: tCommon("lastName"), type: "text", autoComplete: "family-name" },
    { key: "email", label: tAuth("username"), type: "text", autoComplete: "username" },
    { key: "phone", label: `${tCommon("phone")} (${tCommon("optional")})`, type: "tel", autoComplete: "tel", optional: true },
    { key: "dateOfBirth", label: `${tBooking("dateOfBirth")} (${tCommon("optional")})`, type: "date", optional: true },
    { key: "password", label: tCommon("password"), type: "password", autoComplete: "new-password" },
    { key: "confirm", label: tAuth("confirmPassword"), type: "password", autoComplete: "new-password" },
  ];

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {fields.map((f) => (
        <div key={f.key} className="space-y-1.5">
          <Label htmlFor={`reg-${f.key}`}>{f.label}</Label>
          <div className="flex items-center gap-2"><Input
            id={`reg-${f.key}`}
            type={f.type}
            value={form[f.key]}
            onChange={(e) => set(f.key)(e.target.value)}
            autoComplete={f.autoComplete}
            required={!f.optional}
            pattern={f.key === "email" ? "[A-Za-z0-9][A-Za-z0-9_]{0,31}" : undefined}
          />{f.key === "email" && <span>@carevia.com</span>}</div>
        </div>
      ))}
      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--status-rejected-bg)] px-3 py-2 text-sm text-[var(--status-rejected)]"
        >
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "…" : tAuth("register")}
      </Button>
    </form>
  );
}
