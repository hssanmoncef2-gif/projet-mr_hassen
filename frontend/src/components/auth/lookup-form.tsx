"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch, ApiError } from "@/lib/api";

interface LookupResult {
  found: boolean;
  reference?: string;
  status?: string;
  startsAt?: string;
  doctor?: string;
  service?: string;
  cancellable?: boolean;
}

export function LookupForm() {
  const tAuth = useTranslations("auth");
  const tApp = useTranslations("appointments");
  const tCommon = useTranslations("common");
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<LookupResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const data = await apiFetch<LookupResult>("/api/appointments/lookup", {
        method: "POST",
        body: JSON.stringify({ reference, email }),
      });
      setResult(data);
    } catch (err) {
      if (err instanceof ApiError) setResult({ found: false });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="lookup-ref">{tAuth("bookingReference")}</Label>
          <Input
            id="lookup-ref"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="lookup-email">{tCommon("email")}</Label>
          <Input
            id="lookup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "…" : tAuth("checkStatus")}
        </Button>
      </form>

      {result && !result.found && (
        <p className="rounded-xl bg-[var(--status-rejected-bg)] px-4 py-3 text-sm text-[var(--status-rejected)]">
          {tAuth("referenceNotFound")}
        </p>
      )}

      {result?.found && (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[var(--muted-foreground)]">
              {result.doctor} — {result.service}
            </span>
            <StatusBadge status={result.status ?? ""} />
          </div>
          <p className="mt-2 text-sm">
            {result.startsAt
              ? new Date(result.startsAt).toLocaleString(
                  undefined,
                  { dateStyle: "full", timeStyle: "short" },
                )
              : ""}
          </p>
          <p className="mt-1 text-xs text-[var(--muted-foreground)]">
            {tApp("reference")}: {result.reference}
          </p>
        </div>
      )}
    </div>
  );
}