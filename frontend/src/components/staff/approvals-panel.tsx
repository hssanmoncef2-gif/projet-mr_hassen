"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/status-badge";
import { ApiError, apiFetch } from "@/lib/api";
import { authHeaders, useAuth } from "@/lib/auth-client";
import type { Doctor, Service } from "@/lib/content";

/**
 * Approvals queue + walk-in creation (spec §15).
 * Approve/reject via PATCH /api/appointments/:id/status;
 * walk-ins via POST /api/appointments/staff.
 */

interface PendingAppointment {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  doctor: { id: string; firstName: string; lastName: string };
  service: { id: string; nameFr: string; nameEn: string };
  patient: { firstName: string; lastName: string } | null;
  guestFullName: string | null;
  guestEmail: string | null;
}

interface PatientOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface Slot {
  startsAt: string;
  available: boolean;
}

interface DayAvailability {
  status: "open" | "closed";
  slots: Slot[];
}

function fmtWhen(iso: string, locale: "fr" | "en"): string {
  const d = new Date(iso);
  const date = d.toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
  return `${date} · ${time}`;
}

export function ApprovalsPanel({
  doctors,
  services,
}: {
  doctors: Doctor[];
  services: Service[];
}) {
  const t = useTranslations("calendar");
  const tOps = useTranslations("ops");
  const tStaff = useTranslations("staff");
  const tCommon = useTranslations("common");
  const tB = useTranslations("booking");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const { user } = useAuth();
  const doctorId = user?.staff?.doctorId;

  const [pending, setPending] = useState<PendingAppointment[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  // walk-in form state
  const [showWalkIn, setShowWalkIn] = useState(false);
  const [mode, setMode] = useState<"patient" | "guest">("patient");
  const [patients, setPatients] = useState<PatientOption[]>([]);
  const [patientId, setPatientId] = useState("");
  const [gName, setGName] = useState("");
  const [gEmail, setGEmail] = useState("");
  const [gPhone, setGPhone] = useState("");
  const [wDoctor, setWDoctor] = useState("");
  const [wService, setWService] = useState("");
  const [wDate, setWDate] = useState("");
  const [wSlot, setWSlot] = useState<string | null>(null);
  const [slotFetch, setSlotFetch] = useState<{ key: string; state: "ready" | "error"; slots?: Slot[] } | null>(null);
  const [walkBusy, setWalkBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      const doctorFilter = doctorId ? `&doctorId=${encodeURIComponent(doctorId)}` : "";
      const res = await apiFetch<{ items: PendingAppointment[] }>(
        `/api/appointments?status=PENDING&pageSize=100${doctorFilter}`,
        { headers: authHeaders() },
      );
      setPending(res.items);
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [doctorId]);

  useEffect(() => {
    void reload();
    const refresh = () => {
      if (document.visibilityState === "visible") void reload();
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);

  useEffect(() => {
    if (doctorId || !showWalkIn) return;
    let cancelled = false;
    apiFetch<{ items: PatientOption[] }>("/api/patients?pageSize=200", {
      headers: authHeaders(),
    }).then((res) => { if (!cancelled) setPatients(res.items); }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [doctorId, showWalkIn]);

  // walk-in availability fetch
  const wKey = wDoctor && wService && wDate ? `${wDoctor}|${wService}|${wDate}` : null;
  useEffect(() => {
    if (!wKey || !wDoctor || !wService || !wDate) return;
    let cancelled = false;
    apiFetch<DayAvailability>(
      `/api/availability?doctorId=${encodeURIComponent(wDoctor)}&serviceId=${encodeURIComponent(wService)}&date=${encodeURIComponent(wDate)}`,
    )
      .then((d) => {
        if (!cancelled) setSlotFetch({ key: wKey, state: "ready", slots: d.slots });
      })
      .catch(() => {
        if (!cancelled) setSlotFetch({ key: wKey, state: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [wKey, wDoctor, wService, wDate]);
  const wSlotState = !wKey ? null : slotFetch?.key === wKey ? slotFetch.state : "loading";
  const wSlots = wSlotState === "ready" ? (slotFetch?.slots ?? []) : [];

  async function act(id: string, status: string, reason?: string) {
    setBusyId(id);
    try {
      await apiFetch(`/api/appointments/${id}/status`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(reason ? { status, reason } : { status }),
      });
      toast.success(t("updated"));
      setRejectingId(null);
      setRejectReason("");
      await reload();
    } catch {
      toast.error(t("actionFailed"));
    } finally {
      setBusyId(null);
    }
  }

  async function onWalkIn(e: FormEvent) {
    e.preventDefault();
    if (!wDoctor || !wService || !wSlot) return;
    setWalkBusy(true);
    try {
      await apiFetch("/api/appointments/staff", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: wDoctor,
          serviceId: wService,
          startsAt: wSlot,
          ...(mode === "patient"
            ? { patientId }
            : { guestFullName: gName, guestEmail: gEmail, guestPhone: gPhone }),
        }),
      });
      toast.success(tOps("walkInCreated"));
      setWSlot(null);
      setWDate("");
      await reload();
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.status === 409
          ? t("rescheduleError")
          : tCommon("error"),
      );
    } finally {
      setWalkBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------- pending queue */}
      <section className="surface-card rounded-3xl p-6">
        <h2 className="font-display text-xl font-bold tracking-tight">{tStaff("approvals")}</h2>
        {loadError && (
          <div role="alert" className="mt-3 flex items-center gap-3 text-sm text-[var(--destructive)]">
            <span>{tCommon("error")}</span>
            <Button size="sm" variant="outline" onClick={() => void reload()}>{tCommon("retry")}</Button>
          </div>
        )}
        {!loadError && pending === null ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
        ) : !loadError && pending?.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">{tOps("noPending")}</p>
        ) : !loadError && pending ? (
          <ul className="mt-4 space-y-3">
            {pending.map((a) => (
              <li key={a.id} className="rounded-2xl border border-[var(--border)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <p className="font-medium">
                      {fmtWhen(a.startsAt, locale)} ·{" "}
                      {a.patient
                        ? `${a.patient.firstName} ${a.patient.lastName}`
                        : (a.guestFullName ?? "—")}
                    </p>
                    <p className="mt-0.5 text-[var(--muted-foreground)]">
                      Dr. {a.doctor.firstName} {a.doctor.lastName} ·{" "}
                      {locale === "en" ? a.service.nameEn : a.service.nameFr} ·{" "}
                      <span className="font-mono text-xs">{a.reference}</span>
                      {a.guestEmail ? ` · ${a.guestEmail}` : ""}
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busyId === a.id}
                    onClick={() => act(a.id, "CONFIRMED")}
                  >
                    {t("approve")}
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busyId === a.id}
                    onClick={() =>
                      setRejectingId(rejectingId === a.id ? null : a.id)
                    }
                  >
                    {t("reject")}
                  </Button>
                </div>
                {rejectingId === a.id && (
                  <div className="mt-3 space-y-2">
                    <Label htmlFor={`rej-${a.id}`}>{t("reason")}</Label>
                    <Input
                      id={`rej-${a.id}`}
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      maxLength={500}
                      required
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busyId === a.id || !rejectReason.trim()}
                        onClick={() => act(a.id, "REJECTED", rejectReason.trim())}
                      >
                        {t("reject")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setRejectingId(null)}>
                        {tCommon("back")}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {/* ------------------------------------------------------- walk-in */}
      {!doctorId && <section className="surface-card rounded-3xl p-6">
        <Button variant="outline" aria-expanded={showWalkIn} onClick={() => setShowWalkIn(!showWalkIn)}>
          {tOps("walkIn")}
        </Button>
        {showWalkIn && <form onSubmit={onWalkIn} className="mt-4 space-y-4">
          <div className="flex gap-2">
            {(
              [
                ["patient", tOps("existingPatient")],
                ["guest", tOps("guestDetails")],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setMode(key)}
                className={`rounded-xl px-4 py-1.5 text-sm font-medium transition-colors ${
                  mode === key
                    ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                    : "border border-[var(--border)] text-[var(--muted-foreground)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {mode === "patient" ? (
            <div className="max-w-sm space-y-1.5">
              <Label>{tCommon("patient")}</Label>
              <Select
                value={patientId || null}
                onValueChange={(v) => setPatientId(v ? String(v) : "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.firstName} {p.lastName} · {p.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="wi-name">{tCommon("fullName")}</Label>
                <Input id="wi-name" value={gName} onChange={(e) => setGName(e.target.value)} required minLength={2} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wi-email">{tCommon("email")}</Label>
                <Input id="wi-email" type="email" value={gEmail} onChange={(e) => setGEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wi-phone">{tCommon("phone")}</Label>
                <Input id="wi-phone" value={gPhone} onChange={(e) => setGPhone(e.target.value)} required minLength={3} />
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{tB("chooseDoctor")}</Label>
              <Select value={wDoctor || null} onValueChange={(v) => { setWDoctor(v ? String(v) : ""); setWSlot(null); }}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      Dr. {d.firstName} {d.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{tB("chooseService")}</Label>
              <Select value={wService || null} onValueChange={(v) => { setWService(v ? String(v) : ""); setWSlot(null); }}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="—" />
                </SelectTrigger>
                <SelectContent>
                  {services.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {locale === "en" ? s.nameEn : s.nameFr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="wi-date">{tB("chooseDate")}</Label>
            <Input
              id="wi-date"
              type="date"
              value={wDate}
              min={new Date().toISOString().slice(0, 10)}
              onChange={(e) => {
                setWDate(e.target.value);
                setWSlot(null);
              }}
            />
          </div>

          {wSlotState === "loading" && (
            <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
          )}
          {wSlotState === "ready" && (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {wSlots.filter((s) => s.available).length === 0 ? (
                <p className="col-span-full text-sm text-[var(--muted-foreground)]">{tB("noSlots")}</p>
              ) : (
                wSlots.map((s) => (
                  <button
                    key={s.startsAt}
                    type="button"
                    disabled={!s.available}
                    onClick={() => setWSlot(s.startsAt)}
                    className={`rounded-xl border px-2 py-1.5 text-xs font-medium ${
                      wSlot === s.startsAt
                        ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : s.available
                          ? "border-[var(--glass-edge)] surface-card hover:border-[var(--primary)]"
                          : "cursor-not-allowed border-[var(--border)] text-[var(--muted-foreground)] line-through opacity-50"
                    }`}
                  >
                    {fmtWhen(s.startsAt, locale).split(" · ")[1]}
                  </button>
                ))
              )}
            </div>
          )}

          <Button
            type="submit"
            disabled={walkBusy || !wDoctor || !wService || !wSlot || (mode === "patient" ? !patientId : !gName)}
          >
            {tOps("walkIn")}
          </Button>
        </form>}
      </section>}
    </div>
  );
}
