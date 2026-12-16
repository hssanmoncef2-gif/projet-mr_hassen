"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Waitlist queue (spec §14): staff view + remove. Matching/notification is
 * automatic (patients claim via emailed token); staff only curate.
 */

interface WaitlistRow {
  id: string;
  status: string;
  preferredDates: string[];
  preferredTimes: string[];
  service: { id: string; nameFr: string; nameEn: string } | null;
  doctor: { id: string; firstName: string; lastName: string } | null;
  patient: { firstName: string; lastName: string } | null;
  guestFullName: string | null;
  guestEmail: string | null;
}

export function WaitlistPanel() {
  const tOps = useTranslations("ops");
  const tStaff = useTranslations("staff");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [rows, setRows] = useState<WaitlistRow[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(
    () =>
      apiFetch<WaitlistRow[]>("/api/waitlist", { headers: authHeaders() }).then(
        setRows,
      ),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setRows([]);
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function remove(id: string) {
    setBusyId(id);
    try {
      await apiFetch(`/api/waitlist/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      toast.success(tOps("removed"));
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="surface-card rounded-3xl p-6">
      <h2 className="font-display text-xl font-bold tracking-tight">{tStaff("waitlist")}</h2>
      {rows === null ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tOps("waitlistEmpty")}</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {rows.map((w) => (
            <li
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm"
            >
              <span>
                {w.patient
                  ? `${w.patient.firstName} ${w.patient.lastName}`
                  : (w.guestFullName ?? w.guestEmail ?? "—")}
                {w.service
                  ? ` · ${locale === "en" ? w.service.nameEn : w.service.nameFr}`
                  : ""}
                {w.doctor ? ` · Dr. ${w.doctor.firstName} ${w.doctor.lastName}` : ""}
                {w.preferredDates.length > 0
                  ? ` · ${w.preferredDates.map((d) => String(d).slice(0, 10)).join(", ")}`
                  : ""}
                {w.preferredTimes.length > 0 ? ` · ${w.preferredTimes.join(", ")}` : ""}
              </span>
              <span className="flex items-center gap-2">
                <StatusBadge status={w.status} />
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busyId === w.id}
                  onClick={() => remove(w.id)}
                >
                  {tOps("removeEntry")}
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}