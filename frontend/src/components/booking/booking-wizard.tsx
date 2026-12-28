"use client";

import Image from "next/image";
import { Search, ArrowUpRight } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch } from "@/lib/api";
import { authHeaders, useAuth } from "@/lib/auth-client";
import { doctorMatchesService, initialBooking, normalizeSearch } from "@/lib/booking";
import { pick, type Doctor, type Service } from "@/lib/content";

/**
 * Booking wizard (spec §8): service → doctor → date → slot → info → result.
 * Works for guests (POST /api/appointments) and signed-in patients
 * (POST /api/appointments/book). Times are clinic-local wall-clock stored
 * UTC-naive, so slots are formatted from their UTC parts.
 */

type Step = "service" | "doctor" | "date" | "info" | "done";

interface Slot {
  startsAt: string;
  endsAt: string;
  available: boolean;
  reason?: "break" | "booked" | "cooldown";
}

interface DayAvailability {
  status: "open" | "closed";
  closedReason?: string;
  durationMin: number;
  slots: Slot[];
}

interface BookingResult {
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  message: "confirmed" | "pending_approval";
}

const STEP_ORDER: Step[] = ["service", "doctor", "date", "info"];

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

function fmtDateLabel(key: string, locale: string): string {
  return new Date(`${key}T00:00:00Z`).toLocaleDateString(
    locale === "en" ? "en-GB" : "fr-FR",
    { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" },
  );
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function maxAdvanceKey(): string {
  // clinicSettings.maxAdvanceBookingDays defaults to 60 on the backend
  return new Date(Date.now() + 60 * 86_400_000).toISOString().slice(0, 10);
}

export function BookingWizard({
  services,
  doctors,
}: {
  services: Service[];
  doctors: Doctor[];
}) {
  const t = useTranslations("booking");
  const tCommon = useTranslations("common");
  const tAuth = useTranslations("auth");
  const tNav = useTranslations("nav");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const { user } = useAuth();
  const searchParams = useSearchParams();

  const labels = useTranslations("calendar");
  const [query, setQuery] = useState("");
  const matches = services.filter(s =>
    [pick(s, locale, "name"), pick(s.specialty, locale, "name")].some(value =>
      value && normalizeSearch(value).includes(normalizeSearch(query)),
    ),
  );
  const [initial] = useState(() => initialBooking(services, doctors, searchParams.get("service"), searchParams.get("doctor")));
  const [step, setStep] = useState<Step>(initial.step);
  const [serviceId, setServiceId] = useState(initial.serviceId);
  const [doctorId, setDoctorId] = useState(initial.doctorId);
  const [today] = useState(todayKey);
  const [date, setDate] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);

  // Availability fetch result, keyed by the request it answers (no setState
  // in the effect body — the "loading" state is derived, not stored).
  const [slotFetch, setSlotFetch] = useState<{
    key: string;
    state: "ready" | "error";
    day?: DayAvailability;
  } | null>(null);

  // Guest info (patients are identified by their session)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [additionalInfoEnabled, setAdditionalInfoEnabled] = useState(false);
  const [address, setAddress] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [extraNotes, setExtraNotes] = useState("");

  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingResult | null>(null);

  const service = services.find((s) => s.id === serviceId) ?? null;
  const doctor = doctors.find((d) => d.id === doctorId) ?? null;

  // Load availability whenever doctor + service + date change. reloadKey
  // forces a refetch after a failed submit (slot taken race).
  const requestKey =
    doctorId && serviceId && date
      ? `${doctorId}|${serviceId}|${date}|${reloadKey}`
      : null;
  useEffect(() => {
    if (!requestKey || !doctorId || !serviceId || !date) return;
    let cancelled = false;
    apiFetch<DayAvailability>(
      `/api/availability?doctorId=${encodeURIComponent(doctorId)}&serviceId=${encodeURIComponent(serviceId)}&date=${encodeURIComponent(date)}`,
    )
      .then((d) => {
        if (!cancelled) setSlotFetch({ key: requestKey, state: "ready", day: d });
      })
      .catch(() => {
        if (!cancelled) setSlotFetch({ key: requestKey, state: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [requestKey, doctorId, serviceId, date]);

  const dayState: "loading" | "ready" | "error" | null = !requestKey
    ? null
    : slotFetch?.key === requestKey
      ? slotFetch.state
      : "loading";
  const day = dayState === "ready" ? (slotFetch?.day ?? null) : null;

  const goNext = useCallback((from: Step) => {
    const i = STEP_ORDER.indexOf(from);
    if (i >= 0 && i < STEP_ORDER.length - 1) setStep(STEP_ORDER[i + 1]);
  }, []);

  function reset() {
    setStep("service");
    setQuery("");
    setServiceId(null);
    setDoctorId(null);
    setDate("");
    setSlotFetch(null);
    setReloadKey((k) => k + 1);
    setSelectedSlot(null);
    setResult(null);
    setSubmitError(null);
    setFullName("");
    setEmail("");
    setPhone("");
    setAdditionalInfoEnabled(false);
    setAddress("");
    setEmergencyContact("");
    setExtraNotes("");
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!serviceId || !doctorId || !selectedSlot) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const extra = additionalInfoEnabled
        ? {
            additionalInfoEnabled: true,
            ...(address ? { address } : {}),
            ...(emergencyContact ? { emergencyContact } : {}),
            ...(extraNotes ? { extraNotes } : {}),
          }
        : {};
      const res = user
        ? await apiFetch<BookingResult>("/api/appointments/book", {
            method: "POST",
            headers: authHeaders(),
            body: JSON.stringify({
              doctorId,
              serviceId,
              startsAt: selectedSlot,
              ...extra,
            }),
          })
        : await apiFetch<BookingResult>("/api/appointments", {
            method: "POST",
            body: JSON.stringify({
              doctorId,
              serviceId,
              startsAt: selectedSlot,
              guestFullName: fullName,
              guestEmail: email,
              guestPhone: phone,
              ...extra,
            }),
          });
      setResult(res);
      setStep("done");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Slot was taken (race): go back to the time grid and refetch.
        setSubmitError(t("slotTaken"));
        setSelectedSlot(null);
        setStep("date");
        setReloadKey((k) => k + 1);
      } else {
        setSubmitError(tAuth("somethingWrong"));
      }
    } finally {
      setBusy(false);
    }
  }

  // ------------------------------------------------------------------ done
  if (step === "done" && result) {
    return (
      <div className="surface-card rise rounded-[1.75rem] p-8 text-center">
        <p
          className={`text-2xl font-semibold ${
            result.message === "confirmed"
              ? "text-[var(--primary)]"
              : "text-[var(--muted-foreground)]"
          }`}
        >
          {result.message === "confirmed"
            ? t("confirmedMessage", { reference: result.reference })
            : t("pendingMessage", { reference: result.reference })}
        </p>
        <p className="mt-4 text-sm text-[var(--muted-foreground)]">
          {t("reference")}
        </p>
        <p className="mt-1 select-all font-mono text-lg font-semibold tracking-wide">
          {result.reference}
        </p>
        <p className="mt-2 text-sm text-[var(--muted-foreground)]">
          {t("keepReference")}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {user ? (
            <Link
              href="/appointments"
              className={buttonVariants({ size: "lg" })}
            >
              {tNav("myAppointments")}
            </Link>
          ) : (
            <>
              <Link
                href="/lookup"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                {tAuth("checkStatus")}
              </Link>
              <Link href="/register" className={buttonVariants({ size: "lg" })}>
                {tAuth("register")}
              </Link>
            </>
          )}
          <Button variant="ghost" onClick={reset}>
            {t("bookAnother")}
          </Button>
        </div>
        {!user && (
          <p className="mt-4 text-sm text-[var(--muted-foreground)]">
            {t("createAccountHint")}
          </p>
        )}
      </div>
    );
  }

  // ----------------------------------------------------------------- steps
  const stepIndex = STEP_ORDER.indexOf(step);

  return (
    <div className="booking-flow surface-raised rounded-[1.75rem] p-5 sm:p-8">
      {/* progress */}
      <ol className="booking-progress">
        {STEP_ORDER.map((s, i) => (
          <li key={s} aria-current={i === stepIndex ? "step" : undefined} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-full font-semibold transition-all duration-300 ${
                i <= stepIndex
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-[var(--muted)] text-[var(--muted-foreground)]"
              }`}
            >
              {i + 1}
            </span>
            <span
              className={
                i === stepIndex
                  ? "text-[var(--foreground)]"
                  : "text-[var(--muted-foreground)]"
              }
            >
              {s === "service"
                ? t("chooseService")
                : s === "doctor"
                  ? t("chooseDoctor")
                  : s === "date"
                    ? t("chooseTime")
                    : t("yourInfo")}
            </span>
            {i < STEP_ORDER.length - 1 && (
              <span aria-hidden className={`h-px w-6 transition-colors duration-500 ${i < stepIndex ? "bg-[var(--primary)]" : "bg-[var(--border)]"}`} />
            )}
          </li>
        ))}
      </ol>

      {submitError && (
        <p
          role="alert"
          className="mb-4 rounded-xl border border-[var(--destructive)]/40 bg-[var(--destructive)]/10 px-4 py-2.5 text-sm text-[var(--destructive)]"
        >
          {submitError}
        </p>
      )}

      {/* ------------------------------------------------------- 1. service */}
      {step === "service" && (
        <div key={step}>
          <h2 className="font-display text-xl font-bold tracking-tight">{t("chooseService")}</h2>
          <label className="booking-search">
            <Search size={18} />
            <input type="search" aria-label={labels("searchService")} placeholder={labels("searchService")}
              value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {matches.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setServiceId(s.id);
                  setDoctorId(null);
                  setDate("");
                  setSelectedSlot(null);
                  goNext("service");
                }}
                className={`rounded-2xl border border-[var(--glass-edge)] p-4 text-left lift surface-card hover:border-[var(--primary)] ${
                  serviceId === s.id
                    ? "border-[var(--primary)] bg-[var(--primary)]/5"
                    : "border-[var(--border)]"
                }`}
              >
                <span className="flex items-center justify-between gap-2 font-semibold">{pick(s, locale, "name")}<ArrowUpRight size={16} /></span>
                <span className="mt-1 block text-xs text-[var(--muted-foreground)]">
                  {pick(s.specialty, locale, "name")} · {s.defaultDurationMin} min
                </span>
              </button>
            ))}
            {matches.length === 0 && (
              <p className="text-sm text-[var(--muted-foreground)]">
                {labels("noService")}
              </p>
            )}
          </div>
        </div>
      )}

      {/* -------------------------------------------------------- 2. doctor */}
      {step === "doctor" && (
        <div key={step}>
          <h2 className="font-display text-xl font-bold tracking-tight">{t("chooseDoctor")}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {doctors.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  if (service && !doctorMatchesService(d, service)) {
                    const matchingService = services.find((item) => doctorMatchesService(d, item));
                    if (matchingService) setServiceId(matchingService.id);
                  }
                  setDoctorId(d.id);
                  setDate("");
                  setSelectedSlot(null);
                  goNext("doctor");
                }}
                className={`flex items-center gap-3 rounded-2xl border border-[var(--glass-edge)] p-4 text-left lift surface-card hover:border-[var(--primary)] ${
                  doctorId === d.id
                    ? "border-[var(--primary)] bg-[var(--primary)]/5"
                    : "border-[var(--border)]"
                }`}
              >
                {d.photoUrl && !d.photoUrl.startsWith("/images/doctors/") ? (
                  <Image src={d.photoUrl} alt="" width={48} height={48} className="h-12 w-12 rounded-full object-cover" />
                ) : <span className="doctor-avatar" aria-hidden data-initials={(d.firstName?.[0] ?? "") + (d.lastName?.[0] ?? "")} />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">
                    Dr. {d.firstName} {d.lastName}
                  </span>
                  <span className="mt-0.5 block break-words text-xs leading-4 text-[var(--muted-foreground)]">
                    {d.specialties.map((sp) => pick(sp, locale, "name")).join(", ")}
                  </span>
                </span>
              </button>
            ))}
            {doctors.length === 0 && (
              <p className="text-sm text-[var(--muted-foreground)]">
                {tCommon("noResults")}
              </p>
            )}
          </div>
          <div className="mt-5">
            <Button variant="ghost" onClick={() => setStep("service")}>
              {tCommon("back")}
            </Button>
          </div>
        </div>
      )}

      {/* ----------------------------------------------------- 3. date+slot */}
      {step === "date" && (
        <div key={step}>
          <h2 className="font-display text-xl font-bold tracking-tight">{t("chooseDate")}</h2>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {service ? pick(service, locale, "name") : ""}
            {doctor ? ` · Dr. ${doctor.firstName} ${doctor.lastName}` : ""}
          </p>
          <div className="mt-4 max-w-xs space-y-1.5">
            <Label htmlFor="book-date">{t("chooseDate")}</Label>
            <Input
              id="book-date"
              type="date"
              value={date}
              min={today}
              max={maxAdvanceKey()}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedSlot(null);
              }}
            />
          </div>

          <div className="date-strip">
            {Array.from({ length: 7 }, (_, index) => {
              const day = new Date(Date.parse(today) + index * 86400000);
              const key = day.toISOString().slice(0,10);
              return (
                <button key={key} type="button" aria-label={fmtDateLabel(key, locale)}
                  aria-pressed={key === date}
                  onClick={() => { setDate(key); setSelectedSlot(null); }}>
                  {day.toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" })}
                  <strong>{day.getUTCDate()}</strong>
                </button>
              );
            })}
          </div>
          {!date && (
            <p className="mt-4 text-sm text-[var(--muted-foreground)]">
              {t("pickDate")}
            </p>
          )}
          {dayState === "loading" && (
            <p className="mt-4 text-sm text-[var(--muted-foreground)]">
              {tCommon("loading")}
            </p>
          )}
          {dayState === "error" && (
            <p role="alert" className="mt-4 text-sm text-[var(--destructive)]">
              {tAuth("somethingWrong")}
            </p>
          )}
          {day && (
            <div className="mt-5">
              {day.status === "closed" ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t("closedDay")}
                </p>
              ) : day.slots.filter((s) => s.available).length === 0 ? (
                <p className="text-sm text-[var(--muted-foreground)]">
                  {t("noSlots")}
                </p>
              ) : (
                <>
                  <h3 className="text-sm font-semibold">
                    {t("availableSlots")} — {fmtDateLabel(date, locale)}
                  </h3>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                    {day.slots.map((slot) => (
                      <button
                        aria-pressed={selectedSlot === slot.startsAt}
                        key={slot.startsAt}
                        type="button"
                        disabled={!slot.available}
                        title={
                          !slot.available && slot.reason
                            ? t(
                                slot.reason === "break"
                                  ? "reasonBreak"
                                  : slot.reason === "booked"
                                    ? "reasonBooked"
                                    : "reasonCooldown",
                              )
                            : undefined
                        }
                        onClick={() => setSelectedSlot(slot.startsAt)}
                        className={`rounded-xl border px-2 py-2 text-sm font-medium transition-colors ${
                          selectedSlot === slot.startsAt
                            ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                            : slot.available
                              ? "border-[var(--glass-edge)] surface-card hover:border-[var(--primary)]"
                              : "cursor-not-allowed border-[var(--border)] text-[var(--muted-foreground)] line-through opacity-50"
                        }`}
                      >
                        {fmtTime(slot.startsAt)}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <div className="mt-6 flex items-center gap-3">
            <Button variant="ghost" onClick={() => setStep("doctor")}>
              {tCommon("back")}
            </Button>
            <Button
              disabled={!selectedSlot}
              onClick={() => goNext("date")}
            >
              {tCommon("next")}
            </Button>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------ 4. info */}
      {step === "info" && (
        <form onSubmit={onSubmit} className="space-y-4">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("yourInfo")}</h2>

          {user ? (
            <p className="rounded-xl bg-[var(--muted)]/50 px-4 py-2.5 text-sm">
              {t("signedInAs", { email: user.email })} —{" "}
              {user.firstName} {user.lastName}
            </p>
          ) : (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="book-name">{tCommon("fullName")}</Label>
                <Input
                  id="book-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                  required
                  minLength={2}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="book-email">{tCommon("email")}</Label>
                  <Input
                    id="book-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="book-phone">{tCommon("phone")}</Label>
                  <Input
                    id="book-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    autoComplete="tel"
                    required
                    minLength={3}
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex items-center gap-2">
            <Checkbox
              id="book-more-info"
              checked={additionalInfoEnabled}
              onCheckedChange={(v) => setAdditionalInfoEnabled(v === true)}
            />
            <Label htmlFor="book-more-info" className="font-normal">
              {t("enableAdditionalInfo")}
            </Label>
          </div>
          {additionalInfoEnabled && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="book-address">{t("address")}</Label>
                <Input
                  id="book-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  maxLength={300}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="book-emergency">
                  {t("emergencyContact")}
                </Label>
                <Input
                  id="book-emergency"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  maxLength={200}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="book-notes">{tCommon("notes")}</Label>
                <Textarea
                  id="book-notes"
                  value={extraNotes}
                  onChange={(e) => setExtraNotes(e.target.value)}
                  maxLength={1000}
                  rows={3}
                />
              </div>
            </div>
          )}

          <p className="text-sm text-[var(--muted-foreground)]">
            {selectedSlot ? `${fmtDateLabel(date, locale)} · ${fmtTime(selectedSlot)}` : ""}
            {service ? ` · ${pick(service, locale, "name")}` : ""}
            {doctor ? ` · Dr. ${doctor.firstName} ${doctor.lastName}` : ""}
          </p>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep("date")}
            >
              {tCommon("back")}
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? t("submitting") : t("submit")}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
