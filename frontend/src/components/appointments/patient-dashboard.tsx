"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarPlus, CalendarDays, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/status-badge";
import { ApiError, apiFetch } from "@/lib/api";
import { ACCESS_TOKEN_KEY } from "@/i18n/config";
import { useAuth } from "@/lib/auth-client";
import { pick, type Doctor, type Service } from "@/lib/content";

/**
 * Patient dashboard (spec §12): own appointments (upcoming/past), cancel,
 * reschedule, waitlist entries, no-slot requests. Everything from the API.
 * Times are clinic-local stored UTC-naive → format from UTC parts.
 */

interface Appointment {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  doctor: { id: string; firstName: string; lastName: string };
  service: { id: string; nameFr: string; nameEn: string };
}

interface WaitlistEntry {
  id: string;
  status: string;
  preferredDates: string[];
  preferredTimes: string[];
  service?: { nameFr: string; nameEn: string } | null;
  doctor?: { firstName: string; lastName: string } | null;
}

interface BookingRequest {
  id: string;
  status: string;
  appointment?: { reference: string; startsAt: string } | null;
  proposedStartsAt?: string | null;
  staffNote?: string | null;
  preferredDates: string[];
  preferredTimes: string[];
  service?: { nameFr: string; nameEn: string } | null;
  doctor?: { firstName: string; lastName: string } | null;
}

interface Slot {
  startsAt: string;
  available: boolean;
  reason?: string;
}

interface DayAvailability {
  status: "open" | "closed";
  slots: Slot[];
}

const CANCELLABLE = new Set(["PENDING", "CONFIRMED"]);

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function fmtDate(iso: string, locale: "fr" | "en"): string {
  return new Date(iso).toLocaleDateString(locale === "en" ? "en-GB" : "fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function authHeaders(): Record<string, string> {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem(ACCESS_TOKEN_KEY)
      : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function serverMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const body = err.body as { message?: unknown } | undefined;
    const msg = Array.isArray(body?.message)
      ? body?.message[0]
      : body?.message;
    if (typeof msg === "string") return msg;
  }
  return fallback;
}

export function PatientDashboard() {
  const t = useTranslations("appointments");
  const tB = useTranslations("booking");
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const tNav = useTranslations("nav");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const { user, loading, logout } = useAuth();

  const [data, setData] = useState<{
    appointments: Appointment[];
    waitlist: WaitlistEntry[];
    requests: BookingRequest[];
  } | null>(null);
  // "now" captured outside render (react-hooks/purity forbids Date.now() there)
  const [nowKey, setNowKey] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [services, setServices] = useState<Service[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);

  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [active, setActive] = useState<{ id: string; kind: "cancel" | "reschedule" } | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [busy, setBusy] = useState(false);

  // Reschedule slot picker (keyed fetch, no setState in effect body)
  const [reschDate, setReschDate] = useState("");
  const [slotFetch, setSlotFetch] = useState<{ key: string; state: "ready" | "error"; day?: DayAvailability } | null>(null);
  const [pickedSlot, setPickedSlot] = useState<string | null>(null);
  const [reschMessage, setReschMessage] = useState("");
  const [counterFor, setCounterFor] = useState<string | null>(null);
  const [counterDate, setCounterDate] = useState("");
  const [counterTime, setCounterTime] = useState("");
  const [counterMessage, setCounterMessage] = useState("");

  // Waitlist / request forms
  const [wlService, setWlService] = useState("");
  const [wlDoctor, setWlDoctor] = useState("");
  const [wlDate, setWlDate] = useState("");
  const [wlTime, setWlTime] = useState("");
  const [reqMessage, setReqMessage] = useState("");

  const isPatient = !!user && user.type === "PATIENT";

  useEffect(() => {
    if (!isPatient) return;
    let cancelled = false;
    Promise.all([
      apiFetch<Appointment[]>("/api/appointments/me", { headers: authHeaders() }),
      apiFetch<WaitlistEntry[]>("/api/waitlist/mine", { headers: authHeaders() }),
      apiFetch<BookingRequest[]>("/api/booking-requests/mine", { headers: authHeaders() }),
    ])
      .then(([appointments, waitlist, requests]) => {
        if (cancelled) return;
        setNowKey(new Date().toISOString());
        setData({ appointments, waitlist, requests });
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [isPatient]);

  // Catalog for the waitlist/request forms (public endpoints)
  useEffect(() => {
    if (!isPatient) return;
    let cancelled = false;
    Promise.all([
      apiFetch<Service[]>("/api/services"),
      apiFetch<Doctor[]>("/api/doctors"),
    ])
      .then(([s, d]) => {
        if (cancelled) return;
        setServices(s);
        setDoctors(d);
      })
      .catch(() => {
        /* forms degrade to empty selects */
      });
    return () => {
      cancelled = true;
    };
  }, [isPatient]);

  // Reschedule availability fetch
  const activeAppt = data?.appointments.find((a) => a.id === active?.id) ?? null;
  const reschKey =
    active?.kind === "reschedule" && activeAppt && reschDate
      ? `${activeAppt.doctor.id}|${activeAppt.service.id}|${reschDate}`
      : null;
  useEffect(() => {
    if (!reschKey || !activeAppt || !reschDate) return;
    let cancelled = false;
    apiFetch<DayAvailability>(
      `/api/availability?doctorId=${encodeURIComponent(activeAppt.doctor.id)}&serviceId=${encodeURIComponent(activeAppt.service.id)}&date=${encodeURIComponent(reschDate)}`,
    )
      .then((d) => {
        if (!cancelled) setSlotFetch({ key: reschKey, state: "ready", day: d });
      })
      .catch(() => {
        if (!cancelled) setSlotFetch({ key: reschKey, state: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [reschKey, activeAppt, reschDate]);
  const slotState = !reschKey
    ? null
    : slotFetch?.key === reschKey
      ? slotFetch.state
      : "loading";
  const reschSlots = slotState === "ready" ? (slotFetch?.day?.slots ?? []) : [];

  function reload() {
    return Promise.all([
      apiFetch<Appointment[]>("/api/appointments/me", { headers: authHeaders() }),
      apiFetch<WaitlistEntry[]>("/api/waitlist/mine", { headers: authHeaders() }),
      apiFetch<BookingRequest[]>("/api/booking-requests/mine", { headers: authHeaders() }),
    ]).then(([appointments, waitlist, requests]) =>
      setData({ appointments, waitlist, requests }),
    );
  }

  async function onCancel(e: FormEvent) {
    e.preventDefault();
    if (!active) return;
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch(`/api/appointments/${active.id}/cancel`, {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(cancelReason ? { reason: cancelReason } : {}),
      });
      setBanner({ kind: "ok", text: t("cancelledSuccess") });
      setActive(null);
      setCancelReason("");
      await reload();
    } catch (err) {
      setBanner({
        kind: "err",
        text: serverMessage(err, t("cancelDeadlineError")),
      });
    } finally {
      setBusy(false);
    }
  }

  async function onReschedule() {
    if (!active || !reschDate) return;
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch("/api/booking-requests/mine/reschedule", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          appointmentId: active.id,
          preferredDates: [reschDate],
          preferredTimes: pickedSlot ? [fmtTime(pickedSlot)] : [],
          ...(reschMessage.trim() ? { message: reschMessage.trim() } : {}),
        }),
      });
      setBanner({ kind: "ok", text: t("rescheduleRequestSent") });
      setActive(null);
      setReschDate("");
      setReschMessage("");
      setPickedSlot(null);
      setSlotFetch(null);
      await reload();
    } catch (err) {
      setBanner({ kind: "err", text: serverMessage(err, tCommon("error")) });
    } finally {
      setBusy(false);
    }
  }

  async function respondToProposal(id: string, action: "accept" | "decline") {
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch(`/api/booking-requests/mine/${id}/${action}-reschedule`, {
        method: "POST", headers: authHeaders(),
      });
      setBanner({ kind: "ok", text: t(action === "accept" ? "proposalAccepted" : "proposalDeclined") });
      await reload();
    } catch (err) {
      setBanner({ kind: "err", text: serverMessage(err, tCommon("error")) });
    } finally {
      setBusy(false);
    }
  }

  async function onCounter(e: FormEvent, id: string) {
    e.preventDefault();
    if (!counterDate) return;
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch(`/api/booking-requests/mine/${id}/counter-reschedule`, {
        method: "POST", headers: authHeaders(),
        body: JSON.stringify({
          preferredDates: [counterDate],
          preferredTimes: counterTime ? [counterTime] : [],
          ...(counterMessage.trim() ? { message: counterMessage.trim() } : {}),
        }),
      });
      setCounterFor(null);
      setCounterDate("");
      setCounterTime("");
      setCounterMessage("");
      setBanner({ kind: "ok", text: t("counterSent") });
      await reload();
    } catch (err) {
      setBanner({ kind: "err", text: serverMessage(err, tCommon("error")) });
    } finally {
      setBusy(false);
    }
  }

  async function onWaitlist(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch("/api/waitlist/mine", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(wlService ? { serviceId: wlService } : {}),
          ...(wlDoctor ? { doctorId: wlDoctor } : {}),
          ...(wlDate ? { preferredDates: [wlDate] } : {}),
          ...(wlTime ? { preferredTimes: [wlTime] } : {}),
        }),
      });
      setBanner({ kind: "ok", text: t("waitlistJoined") });
      setWlDate("");
      setWlTime("");
      await reload();
    } catch (err) {
      setBanner({ kind: "err", text: serverMessage(err, tCommon("error")) });
    } finally {
      setBusy(false);
    }
  }

  async function onRequest(e: FormEvent) {
    e.preventDefault();
    // patientRequestSchema requires serviceId + at least one preferred date
    if (!wlService || !wlDate) {
      setBanner({ kind: "err", text: `${tB("chooseService")} + ${t("preferredDates")}` });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      await apiFetch("/api/booking-requests/mine", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(wlService ? { serviceId: wlService } : {}),
          ...(wlDoctor ? { doctorId: wlDoctor } : {}),
          ...(wlDate ? { preferredDates: [wlDate] } : {}),
          ...(wlTime ? { preferredTimes: [wlTime] } : {}),
          ...(reqMessage ? { message: reqMessage } : {}),
        }),
      });
      setBanner({ kind: "ok", text: t("requestSent") });
      setReqMessage("");
      await reload();
    } catch (err) {
      setBanner({ kind: "err", text: serverMessage(err, tCommon("error")) });
    } finally {
      setBusy(false);
    }
  }

  async function onWithdraw(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/waitlist/mine/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      await reload();
    } catch {
      setBanner({ kind: "err", text: tCommon("error") });
    } finally {
      setBusy(false);
    }
  }

  // ---------------------------------------------------------------- gating
  if (loading) {
    return (
      <div className="surface-card rounded-3xl p-8">
        <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="surface-card rounded-[1.75rem] p-8 text-center">
        <p className="text-[var(--muted-foreground)]">{t("signInRequired")}</p>
        <Link href="/login" className={`${buttonVariants({ size: "lg" })} mt-4`}>
          {tAuth("patientLogin")}
        </Link>
      </div>
    );
  }
  if (!isPatient) {
    return (
      <div className="surface-card rounded-[1.75rem] p-8 text-center">
        <p className="text-[var(--muted-foreground)]">{t("signInRequired")}</p>
        <Link href="/staff/login" className={`${buttonVariants({ variant: "outline", size: "lg" })} mt-4`}>
          {tNav("staffLogin")}
        </Link>
      </div>
    );
  }

  const now = nowKey ? new Date(nowKey).getTime() : 0;
  const all = data?.appointments ?? [];
  const upcoming = all
    .filter((a) => CANCELLABLE.has(a.status) && new Date(a.startsAt).getTime() >= now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = all
    .filter((a) => !upcoming.includes(a))
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));

  return (
    <div className="space-y-6 patient-workspace">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{user.firstName} {user.lastName}</span>
        <Button variant="ghost" size="sm" onClick={() => logout()}>
          <LogOut />{tCommon("logout")}
        </Button>
      </div>
      {banner && (
        <p
          role="status"
          className={`rounded-xl px-4 py-2.5 text-sm ${
            banner.kind === "ok"
              ? "border border-[var(--primary)]/40 bg-[var(--primary)]/10 text-[var(--primary)]"
              : "border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 text-[var(--destructive)]"
          }`}
        >
          {banner.text}
        </p>
      )}
      {loadError && (
        <p role="alert" className="rounded-xl px-4 py-2.5 text-sm text-[var(--destructive)]">
          {t("loadError")}
        </p>
      )}

      {/* ------------------------------------------------------- upcoming */}
      <section className="surface-card rise rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-tight">{t("upcoming")}</h2>
          <Link href="/book" className={buttonVariants()}><CalendarPlus />{tB("title")}</Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">
            {t("noAppointments")}
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {upcoming.map((a) => (
              <li key={a.id} className="patient-visit rounded-2xl border border-[var(--border)] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-2 font-semibold">
                      <CalendarDays size={18} className="text-primary" />
                      {fmtDate(a.startsAt, locale)} · {fmtTime(a.startsAt)}–{fmtTime(a.endsAt)}
                    </p>
                    <p className="mt-2 text-sm text-[var(--muted-foreground)]">
                      Dr. {a.doctor.firstName} {a.doctor.lastName} ·{" "}
                      {locale === "en" ? a.service.nameEn : a.service.nameFr} ·{" "}
                      <span className="font-mono text-xs">{a.reference}</span>
                    </p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>

                {CANCELLABLE.has(a.status) && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setActive(
                          active?.id === a.id && active.kind === "cancel"
                            ? null
                            : { id: a.id, kind: "cancel" },
                        )
                      }
                    >
                      {t("cancelAppointment")}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActive(
                          active?.id === a.id && active.kind === "reschedule"
                            ? null
                            : { id: a.id, kind: "reschedule" },
                        );
                        setReschDate("");
                        setPickedSlot(null);
                        setSlotFetch(null);
                        setReschMessage("");
                      }}
                    >
                      {t("reschedule")}
                    </Button>
                  </div>
                )}

                {active?.id === a.id && active.kind === "cancel" && (
                  <form onSubmit={onCancel} className="mt-3 space-y-2">
                    <Label htmlFor={`reason-${a.id}`}>{t("cancelReason")}</Label>
                    <Input
                      id={`reason-${a.id}`}
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      maxLength={500}
                    />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" variant="destructive" disabled={busy}>
                        {t("cancelAppointment")}
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setActive(null)}>
                        {tCommon("back")}
                      </Button>
                    </div>
                  </form>
                )}

                {active?.id === a.id && active.kind === "reschedule" && (
                  <div className="mt-3 space-y-3">
                    <p className="text-sm font-medium">{t("rescheduleTitle")}</p>
                    <div className="max-w-xs space-y-1.5">
                      <Label htmlFor={`resch-date-${a.id}`}>{tB("chooseDate")}</Label>
                      <Input
                        id={`resch-date-${a.id}`}
                        type="date"
                        value={reschDate}
                        min={new Date().toISOString().slice(0, 10)}
                        onChange={(e) => {
                          setReschDate(e.target.value);
                          setPickedSlot(null);
                        }}
                      />
                    </div>
                    {slotState === "loading" && (
                      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
                    )}
                    {slotState === "error" && (
                      <p className="text-sm text-[var(--destructive)]">{tCommon("error")}</p>
                    )}
                    {slotState === "ready" && (
                      reschSlots.filter((s) => s.available).length === 0 ? (
                        <p className="text-sm text-[var(--muted-foreground)]">{tB("noSlots")}</p>
                      ) : (
                        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                          {reschSlots.map((s) => (
                            <button
                              key={s.startsAt}
                              type="button"
                              disabled={!s.available}
                              onClick={() => setPickedSlot(s.startsAt)}
                              className={`rounded-xl border px-2 py-1.5 text-xs font-medium ${
                                pickedSlot === s.startsAt
                                  ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                                  : s.available
                                    ? "border-[var(--glass-edge)] surface-card hover:border-[var(--primary)]"
                                    : "cursor-not-allowed border-[var(--border)] text-[var(--muted-foreground)] line-through opacity-50"
                              }`}
                            >
                              {fmtTime(s.startsAt)}
                            </button>
                          ))}
                        </div>
                      )
                    )}
                    <div className="space-y-1.5">
                      <Label htmlFor={`resch-message-${a.id}`}>{t("rescheduleMessage")}</Label>
                      <Textarea id={`resch-message-${a.id}`} value={reschMessage}
                        onChange={(e) => setReschMessage(e.target.value)} maxLength={1000} />
                    </div>
                    <p className="text-xs text-[var(--muted-foreground)]">{t("reschedulePendingHint")}</p>
                    <div className="flex gap-2">
                      <Button size="sm" disabled={!reschDate || busy} onClick={onReschedule}>
                        {t("sendRescheduleRequest")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setActive(null)}>
                        {tCommon("back")}
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ----------------------------------------------------------- past */}
      <section className="surface-card rise rounded-3xl p-6" style={{ "--d": "70ms" } as React.CSSProperties}>
        <h2 className="font-display text-xl font-bold tracking-tight">{t("past")}</h2>
        {past.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">{t("empty")}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {past.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm"
              >
                <span>
                  {fmtDate(a.startsAt, locale)} · {fmtTime(a.startsAt)} · Dr.{" "}
                  {a.doctor.firstName} {a.doctor.lastName} ·{" "}
                  {locale === "en" ? a.service.nameEn : a.service.nameFr}
                </span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ------------------------------------------------------ waitlist */}
      <section className="surface-card rise rounded-3xl p-6" style={{ "--d": "140ms" } as React.CSSProperties}>
        <h2 className="font-display text-xl font-bold tracking-tight">{t("myWaitlist")}</h2>
        {(data?.waitlist.length ?? 0) === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">{t("empty")}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {data!.waitlist.map((w) => (
              <li
                key={w.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--border)] p-3 text-sm"
              >
                <span>
                  {w.service ? (locale === "en" ? w.service.nameEn : w.service.nameFr) : "—"}
                  {w.doctor ? ` · Dr. ${w.doctor.firstName} ${w.doctor.lastName}` : ""}
                  {w.preferredDates.length > 0
                    ? ` · ${w.preferredDates.map((d) => d.slice(0, 10)).join(", ")}`
                    : ""}
                  {w.preferredTimes.length > 0 ? ` · ${w.preferredTimes.join(", ")}` : ""}
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={w.status} />
                  {w.status === "WAITING" && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => onWithdraw(w.id)}>
                      {t("withdraw")}
                    </Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ------------------------------------------------------- requests */}
      <section className="surface-card rise rounded-3xl p-6" style={{ "--d": "210ms" } as React.CSSProperties}>
        <h2 className="font-display text-xl font-bold tracking-tight">{t("myRequests")}</h2>
        {(data?.requests.length ?? 0) === 0 ? (
          <p className="mt-3 text-sm text-[var(--muted-foreground)]">{t("empty")}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {data!.requests.map((r) => (
              <li
                key={r.id}
                className="rounded-2xl border border-[var(--border)] p-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {r.appointment ? `${t("rescheduleRequestFor")} ${r.appointment.reference} · ` : ""}
                    {r.service ? (locale === "en" ? r.service.nameEn : r.service.nameFr) : "—"}
                    {r.doctor ? ` · Dr. ${r.doctor.firstName} ${r.doctor.lastName}` : ""}
                    {r.preferredDates.length > 0
                      ? ` · ${r.preferredDates.map((d) => String(d).slice(0, 10)).join(", ")}`
                      : ""}
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                {r.staffNote && <p className="mt-2 text-[var(--muted-foreground)]">{r.staffNote}</p>}
                {r.appointment && r.status === "OFFERED" && r.proposedStartsAt && (
                  <div className="mt-3 space-y-3 rounded-xl bg-[var(--accent)] p-3">
                    <p className="font-medium">{t("staffProposedTime")}: {fmtDate(r.proposedStartsAt, locale)} · {fmtTime(r.proposedStartsAt)}</p>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => respondToProposal(r.id, "accept")}>{t("acceptProposal")}</Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => respondToProposal(r.id, "decline")}>{t("declineProposal")}</Button>
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => {
                        setCounterFor(counterFor === r.id ? null : r.id);
                        setCounterDate(""); setCounterTime(""); setCounterMessage("");
                      }}>{t("suggestAnotherTime")}</Button>
                    </div>
                    {counterFor === r.id && (
                      <form onSubmit={(event) => onCounter(event, r.id)} className="space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <Input aria-label={tB("chooseDate")} type="date" required min={new Date().toISOString().slice(0, 10)}
                            value={counterDate} onChange={(e) => setCounterDate(e.target.value)} className="max-w-48" />
                          <Input aria-label={t("preferredTimes")} type="time" value={counterTime}
                            onChange={(e) => setCounterTime(e.target.value)} className="max-w-36" />
                        </div>
                        <Input aria-label={t("rescheduleMessage")} value={counterMessage}
                          onChange={(e) => setCounterMessage(e.target.value)} maxLength={1000} />
                        <Button size="sm" type="submit" disabled={busy || !counterDate}>{t("sendCounterProposal")}</Button>
                      </form>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ------------------------------------------- waitlist + request forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={onWaitlist} className="surface-card space-y-3 rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{tB("joinWaitlist")}</h2>
          <div className="space-y-1.5">
            <Label>{tB("chooseService")}</Label>
            <Select
              value={wlService || null}
              onValueChange={(v) => setWlService(v ? String(v) : "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {pick(s, locale, "name")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>{tB("chooseDoctor")}</Label>
            <Select
              value={wlDoctor || null}
              onValueChange={(v) => setWlDoctor(v ? String(v) : "")}
            >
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
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="wl-date">{t("preferredDates")}</Label>
              <Input id="wl-date" type="date" value={wlDate} onChange={(e) => setWlDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wl-time">{t("preferredTimes")}</Label>
              <Input id="wl-time" type="time" value={wlTime} onChange={(e) => setWlTime(e.target.value)} />
            </div>
          </div>
          <Button type="submit" disabled={busy}>
            {tB("joinWaitlist")}
          </Button>
        </form>

        <form onSubmit={onRequest} className="surface-card space-y-3 rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{tB("requestAppointment")}</h2>
          <p className="text-sm text-[var(--muted-foreground)]">{tB("noSlots")}</p>
          <div className="space-y-1.5">
            <Label>{tB("chooseService")}</Label>
            <Select
              value={wlService || null}
              onValueChange={(v) => setWlService(v ? String(v) : "")}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="—" />
              </SelectTrigger>
              <SelectContent>
                {services.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {pick(s, locale, "name")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="req-message">{tCommon("notes")}</Label>
            <Input
              id="req-message"
              value={reqMessage}
              onChange={(e) => setReqMessage(e.target.value)}
              maxLength={500}
            />
          </div>
          <Button type="submit" variant="outline" disabled={busy}>
            {tB("requestAppointment")}
          </Button>
        </form>
      </div>
    </div>
  );
}

