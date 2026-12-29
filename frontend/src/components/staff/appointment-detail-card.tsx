"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { UserCheck, CalendarDays, Mail, Stethoscope, Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Appointment detail card (reference "Ink & Brass" board style): a floating
 * card anchored next to the clicked calendar block — patient header with
 * status pill, date/time, doctor, service, and the staff status actions
 * (approve / reject / complete / no-show / cancel). Used by the staff
 * calendar and the per-doctor day grid. Replaces the old modal dialog.
 */

export interface DetailAppointment {
  id: string;
  doctorId: string;
  serviceId: string;
  reference: string;
  status: string;
  checkedInAt?: string | null;
  startsAt: string;
  endsAt: string;
  doctorName: string;
  serviceName: string;
  patientName: string;
  guestEmail?: string | null;
}

export interface CardAnchor {
  x: number;
  y: number;
}

/** Vivid per-status class (see .cal-ev-* in globals.css). */
export const CAL_CLASS: Record<string, string> = {
  PENDING: "cal-ev-pending",
  CONFIRMED: "cal-ev-confirmed",
  COMPLETED: "cal-ev-completed",
  CANCELLED: "cal-ev-cancelled",
  REJECTED: "cal-ev-rejected",
  NO_SHOW: "cal-ev-noshow",
};

export const STATUS_I18N: Record<string, string> = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  REJECTED: "rejected",
  NO_SHOW: "noShow",
};

export function calClass(status: string): string {
  return `cal-ev ${CAL_CLASS[status] ?? CAL_CLASS.PENDING}`;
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

const CARD_W = 340;
const CARD_H_EST = 420;

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function fmtDate(iso: string, locale: "fr" | "en"): string {
  return new Date(iso).toLocaleDateString(
    locale === "en" ? "en-GB" : "fr-FR",
    { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" },
  );
}

export function AppointmentDetailCard({
  appointment,
  anchor,
  onOpenChange,
  onChanged,
}: {
  appointment: DetailAppointment | null;
  anchor: CardAnchor | null;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const t = useTranslations("calendar");
  const tCommon = useTranslations("common");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [showReschedule, setShowReschedule] = useState(false);
  const [newDate, setNewDate] = useState("");
  const [slots, setSlots] = useState<Array<{ startsAt: string; available: boolean }>>([]);
  const [slotState, setSlotState] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [newSlot, setNewSlot] = useState("");
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showReschedule || !newDate || !appointment) return;
    let cancelled = false;
    const doctorId = appointment.doctorId;
    const serviceId = appointment.serviceId;
    setSlotState("loading");
    setNewSlot("");
    apiFetch<{ slots: Array<{ startsAt: string; available: boolean }> }>(
      `/api/availability?doctorId=${encodeURIComponent(doctorId)}&serviceId=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(newDate)}`,
    ).then((result) => {
      if (!cancelled) { setSlots(result.slots); setSlotState("ready"); }
    }).catch(() => {
      if (!cancelled) setSlotState("error");
    });
    return () => { cancelled = true; };
  }, [appointment, newDate, showReschedule]);

  // Dismiss on outside click or Escape, like a popover.
  useEffect(() => {
    if (!appointment || !anchor) return;
    function onPointerDown(e: PointerEvent) {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onOpenChange(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [appointment, anchor, onOpenChange]);

  if (!appointment || !anchor) return null;

  async function act(status: string, needsReason?: boolean) {
    if (!appointment) return;
    if (needsReason && !reason.trim()) {
      setPendingAction(status);
      return; // reveal the reason field first
    }
    setBusy(true);
    try {
      const checkIn = status === "check-in";
      await apiFetch(`/api/appointments/${appointment.id}/${checkIn ? "check-in" : "status"}`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: checkIn ? undefined : JSON.stringify(reason.trim() ? { status, reason: reason.trim() } : { status }),
      });
      toast.success(t("updated"));
      setReason("");
      setPendingAction(null);
      onOpenChange(false);
      onChanged();
    } catch {
      toast.error(t("actionFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function reschedule() {
    if (!appointment || !newSlot) return;
    setBusy(true);
    try {
      await apiFetch(`/api/appointments/${appointment.id}/reschedule`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ startsAt: newSlot }),
      });
      toast.success(t("rescheduled"));
      onOpenChange(false);
      onChanged();
    } catch {
      toast.error(t("rescheduleError"));
    } finally {
      setBusy(false);
    }
  }

  const visible = ACTIONS.filter((a) => a.from.includes(appointment.status));

  // Clamp the card inside the viewport, flipping to the left of the anchor
  // when it would overflow the right edge.
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const left = Math.max(
    8,
    Math.min(anchor.x + 14, anchor.x + 14 + CARD_W > vw - 8 ? anchor.x - CARD_W - 14 : vw - CARD_W - 8),
  );
  const top = Math.max(8, Math.min(anchor.y + 10, vh - CARD_H_EST));

  const initials = appointment.patientName
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return createPortal(
    <div
      ref={cardRef}
      role="dialog"
      aria-label={appointment.patientName}
      className="appt-card"
      style={{ left, top, width: Math.min(CARD_W, vw - 16), maxHeight: vh - top - 8, overflowY: "auto" }}
    >
      {/* Patient header — avatar initials, name, reference, status pill */}
      <div className="flex items-start gap-3 border-b border-[var(--border)] p-4">
        <span
          aria-hidden
          className="font-display grid size-10 shrink-0 place-items-center rounded-full bg-[var(--muted)] text-sm font-bold text-[var(--foreground)]"
        >
          {initials || "?"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold leading-tight">
            {appointment.patientName}
          </p>
          <p className="font-mono text-[0.6875rem] text-[var(--muted-foreground)]">
            #{appointment.reference}
          </p>
        </div>
        <StatusBadge status={appointment.status} className="shrink-0" />
        <button
          type="button"
          aria-label={tCommon("close")}
          onClick={() => onOpenChange(false)}
          className="shrink-0 rounded-md p-1 text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
        >
          <X className="size-4" />
        </button>
      </div>

      {/* Info rows */}
      <div className="space-y-2.5 p-4 text-sm">
        <p className="flex items-center gap-2.5">
          <CalendarDays className="size-4 shrink-0 text-[var(--muted-foreground)]" />
          <span className="font-semibold">{fmtDate(appointment.startsAt, locale)}</span>
          <span dir="ltr" className="ml-auto font-mono text-[0.8125rem] font-semibold text-[var(--primary)]">
            {fmtTime(appointment.startsAt)} – {fmtTime(appointment.endsAt)}
          </span>
        </p>
        <p className="flex items-center gap-2.5">
          <Stethoscope className="size-4 shrink-0 text-[var(--muted-foreground)]" />
          <span className="truncate font-semibold">{appointment.doctorName}</span>
        </p>
        <p className="flex items-center gap-2.5">
          <Tag className="size-4 shrink-0 text-[var(--muted-foreground)]" />
          <span className="truncate">{appointment.serviceName}</span>
        </p>
        {appointment.guestEmail ? (
          <p className="flex items-center gap-2.5">
            <Mail className="size-4 shrink-0 text-[var(--muted-foreground)]" />
            <span className="truncate text-[var(--muted-foreground)]">{appointment.guestEmail}</span>
          </p>
        ) : null}
      </div>

      {appointment.checkedInAt && (
        <p className="flex items-center gap-2 px-4 pb-4 text-sm font-medium text-[var(--success)]">
          <UserCheck size={17} />{t("checkedIn")} · {fmtDate(appointment.checkedInAt, locale)} {fmtTime(appointment.checkedInAt)}
        </p>
      )}
      {(appointment.status === "PENDING" || appointment.status === "CONFIRMED") && (
        <div className="space-y-3 border-t border-[var(--border)] p-4">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setShowReschedule((value) => !value)}>
            {t("changeAppointment")}
          </Button>
          {showReschedule && (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor={`new-date-${appointment.id}`}>{t("newDate")}</Label>
                <Input id={`new-date-${appointment.id}`} type="date" min={new Date().toISOString().slice(0, 10)} value={newDate} onChange={(event) => setNewDate(event.target.value)} />
              </div>
              {slotState === "loading" && <p className="text-sm">{tCommon("loading")}</p>}
              {slotState === "error" && <p className="text-sm text-[var(--destructive)]">{tCommon("error")}</p>}
              {slotState === "ready" && (
                <div className="flex flex-wrap gap-2">
                  {slots.filter((slot) => slot.available).length === 0 ? <p className="text-sm">{t("noAvailableTimes")}</p> :
                    slots.filter((slot) => slot.available).map((slot) => (
                      <Button key={slot.startsAt} size="sm" variant={newSlot === slot.startsAt ? "default" : "outline"} onClick={() => setNewSlot(slot.startsAt)}>{fmtTime(slot.startsAt)}</Button>
                    ))}
                </div>
              )}
              <Button size="sm" disabled={busy || !newSlot} onClick={() => void reschedule()}>{t("confirmChange")}</Button>
            </div>
          )}
        </div>
      )}
      {/* Status actions */}
      {visible.length > 0 && (
        <div className="space-y-3 border-t border-[var(--border)] bg-[var(--surface-2)] p-4">
          {(pendingAction || reason !== "") && (
            <div className="space-y-1.5">
              <Label htmlFor={`appt-reason-${appointment.id}`}>{t("reason")}</Label>
              <Input
                id={`appt-reason-${appointment.id}`}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={500}
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {appointment.status === "CONFIRMED" && !appointment.checkedInAt && (
              <Button size="sm" disabled={busy} onClick={() => act("check-in")}><UserCheck />{t("checkIn")}</Button>
            )}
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
    </div>,
    document.body,
  );
}
