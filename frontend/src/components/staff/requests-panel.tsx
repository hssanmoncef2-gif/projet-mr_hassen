"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * No-slot request queue (spec §13): staff offer alternatives / fulfill /
 * close via PATCH /api/booking-requests/:id {status, staffNote}.
 * A request never silently creates an appointment.
 */

interface QueueRequest {
  id: string;
  status: string;
  preferredDates: string[];
  preferredTimes: string[];
  message: string | null;
  service: { id: string; nameFr: string; nameEn: string } | null;
  doctor: { id: string; firstName: string; lastName: string } | null;
  patient: { firstName: string; lastName: string; email: string } | null;
  guestFullName: string | null;
  guestEmail: string | null;
}

export function RequestsPanel() {
  const tOps = useTranslations("ops");
  const tStaff = useTranslations("staff");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [requests, setRequests] = useState<QueueRequest[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const reload = useCallback(
    () =>
      apiFetch<QueueRequest[]>("/api/booking-requests", {
        headers: authHeaders(),
      }).then(setRequests),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setRequests([]);
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function update(id: string, status: string, staffNote?: string) {
    setBusyId(id);
    try {
      await apiFetch(`/api/booking-requests/${id}`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(staffNote ? { status, staffNote } : { status }),
      });
      toast.success(tOps("saved"));
      setNoteFor(null);
      setNote("");
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="surface-card rounded-3xl p-6">
      <h2 className="font-display text-xl font-bold tracking-tight">{tStaff("requests")}</h2>
      {requests === null ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      ) : requests.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tOps("requestsEmpty")}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="rounded-2xl border border-[var(--border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <p className="font-medium">
                    {r.patient
                      ? `${r.patient.firstName} ${r.patient.lastName}`
                      : (r.guestFullName ?? "—")}
                    {r.service
                      ? ` · ${locale === "en" ? r.service.nameEn : r.service.nameFr}`
                      : ""}
                    {r.doctor ? ` · Dr. ${r.doctor.firstName} ${r.doctor.lastName}` : ""}
                  </p>
                  <p className="mt-0.5 text-[var(--muted-foreground)]">
                    {r.preferredDates.map((d) => String(d).slice(0, 10)).join(", ")}
                    {r.preferredTimes.length > 0 ? ` · ${r.preferredTimes.join(", ")}` : ""}
                    {r.patient ? ` · ${r.patient.email}` : r.guestEmail ? ` · ${r.guestEmail}` : ""}
                  </p>
                  {r.message && (
                    <p className="mt-1 text-xs italic text-[var(--muted-foreground)]">
                      “{r.message}”
                    </p>
                  )}
                </div>
                <StatusBadge status={r.status} />
              </div>

              {(r.status === "OPEN" || r.status === "OFFERED") && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === r.id}
                      onClick={() => setNoteFor(noteFor === r.id ? null : r.id)}
                    >
                      {tOps("offerSlot")}
                    </Button>
                    <Button
                      size="sm"
                      disabled={busyId === r.id}
                      onClick={() => update(r.id, "FULFILLED")}
                    >
                      {tOps("fulfilled")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === r.id}
                      onClick={() => update(r.id, "CLOSED")}
                    >
                      {tOps("closed")}
                    </Button>
                  </div>
                  {noteFor === r.id && (
                    <div className="space-y-2">
                      <Label htmlFor={`note-${r.id}`}>{tOps("noteOptional")}</Label>
                      <Input
                        id={`note-${r.id}`}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={1000}
                      />
                      <Button
                        size="sm"
                        disabled={busyId === r.id}
                        onClick={() => update(r.id, "OFFERED", note.trim() || undefined)}
                      >
                        {tOps("offerSlot")}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}