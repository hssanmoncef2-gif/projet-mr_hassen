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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2">
            {t("details")}
            <StatusBadge status={appointment.status} />
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t("details")}
          </DialogDescription>
        </DialogHeader>

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--muted-foreground)]">
              {fmtDate(appointment.startsAt, locale)} · {fmtTime(appointment.startsAt)}–
              {fmtTime(appointment.endsAt)}
            </dt>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--muted-foreground)]">{tCommon("patient")}</dt>
            <dd className="text-right font-medium">
              {appointment.patientName}
              {appointment.guestEmail ? (
                <span className="block text-xs font-normal text-[var(--muted-foreground)]">
                  {appointment.guestEmail}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--muted-foreground)]">{tCommon("doctor")}</dt>
            <dd className="text-right font-medium">{appointment.doctorName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--muted-foreground)]">{tCommon("service")}</dt>
            <dd className="text-right font-medium">{appointment.serviceName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-[var(--muted-foreground)]">{tApp("reference")}</dt>
            <dd className="text-right font-mono text-xs">{appointment.reference}</dd>
          </div>
        </dl>

        {visible.length > 0 && (
          <div className="space-y-3">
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

