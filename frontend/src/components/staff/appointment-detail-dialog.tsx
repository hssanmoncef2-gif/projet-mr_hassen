"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { ApiError, apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Appointment detail dialog with staff status actions (spec §11/§15):
 * approve / reject / complete / no-show / cancel. Used by the staff
 * calendar and the per-doctor day grid.
 */

export interface DetailAppointment {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  doctorName: string;
  serviceName: string;
  patientName: string;
  guestEmail?: string | null;
}

const ACTIONS: Array<{
  status: string;
  labelKey: "approve" | "reject" | "complete" | "noShow" | "cancel";
  variant: "default" | "outline" | "destructive";
  from: string[];
  needsReason?: boolean;
}> = [
  { status: "CONFIRMED", labelKey: "approve", variant: "default", from: ["PENDING"] },
  { status: "REJECTED", labelKey: "reject", variant: "destructive", from: ["PENDING"], needsReason: true },
  { status: "COMPLETED", labelKey: "complete", variant: "outline", from: ["CONFIRMED"] },
  { status: "NO_SHOW", labelKey: "noShow", variant: "outline", from: ["CONFIRMED"] },
  { status: "CANCELLED", labelKey: "cancel", variant: "destructive", from: ["PENDING", "CONFIRMED"] },
];

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function fmtDate(iso: string, locale: "fr" | "en"): string {
  return new Date(iso).toLocaleDateString(
    locale === "en" ? "en-GB" : "fr-FR",
    { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" },
  );
}

export function AppointmentDetailDialog({
  appointment,
  open,
  onOpenChange,
  onChanged,
}: {
  appointment: DetailAppointment | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const t = useTranslations("calendar");
  const tCommon = useTranslations("common");
  const tApp = useTranslations("appointments");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  if (!appointment) return null;

  async function act(status: string, needsReason?: boolean) {
    if (!appointment) return;
    if (needsReason && !reason.trim()) {
      setPendingAction(status);
      return; // reveal the reason field first
    }
    setBusy(true);
    try {
      await apiFetch(`/api/appointments/${appointment.id}/status`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(reason.trim() ? { status, reason: reason.trim() } : { status }),
      });
      toast.success(t("updated"));
      setReason("");
      setPendingAction(null);
      onOpenChange(false);
      onChanged();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? t("actionFailed") : t("actionFailed"),
      );
    } finally {
      setBusy(false);
    }
  }

  const visible = ACTIONS.filter((a) => a.from.includes(appointment.status));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md overflow-hidden p-0">
        {/* Patient header band — avatar initials, name, reference, big status pill */}
        <div className="flex items-start gap-4 border-b border-[var(--border)] bg-[var(--surface-2)] p-6">
          <span
            aria-hidden
            className="font-display grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--primary)] text-xl font-bold text-[var(--primary-foreground)] shadow-[var(--shadow-card)]"
          >
            {appointment.patientName
              .split(" ")
              .map((p) => p[0])
              .slice(0, 2)
              .join("")
              .toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <DialogHeader className="items-start gap-0 text-start">
              <span className="font-mono text-xs text-[var(--muted-foreground)]">
                #{appointment.reference}
              </span>
              <DialogTitle className="font-display text-xl font-bold tracking-tight">
                {appointment.patientName}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {t("details")}
              </DialogDescription>
            </DialogHeader>
            {appointment.guestEmail ? (
              <p className="mt-0.5 truncate text-sm text-[var(--muted-foreground)]">
                {appointment.guestEmail}
              </p>
            ) : null}
          </div>
          <StatusBadge status={appointment.status} className="shrink-0 px-3 py-1.5 text-[0.8rem]" />
        </div>

        <div className="space-y-5 p-6">
          <div className="surface-sunken flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm">
            <span className="font-semibold">
              {fmtDate(appointment.startsAt, locale)}
            </span>
            <span dir="ltr" className="font-mono font-semibold text-[var(--primary)]">
              {fmtTime(appointment.startsAt)}–{fmtTime(appointment.endsAt)}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
            <div>
              <dt className="eyebrow">{tCommon("doctor")}</dt>
              <dd className="mt-1 font-semibold">{appointment.doctorName}</dd>
            </div>
            <div>
              <dt className="eyebrow">{tCommon("service")}</dt>
              <dd className="mt-1 font-semibold">{appointment.serviceName}</dd>
            </div>
          </dl>
        </div>

        {visible.length > 0 && (
          <div className="surface-sunken space-y-3 border-t border-[var(--border)] p-6">
            {(pendingAction || reason !== "") && (
              <div className="space-y-1.5">
                <Label htmlFor="appt-reason">{t("reason")}</Label>
                <Input
                  id="appt-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {visible.map((a) => (
                <Button
                  key={a.status}
                  size="sm"
                  variant={a.variant}
                  disabled={busy}
                  onClick={() => act(a.status, a.needsReason)}
                  className="rounded-full"
                >
                  {t(a.labelKey)}
                </Button>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

