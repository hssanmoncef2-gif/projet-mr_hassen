"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { ApiError, apiFetch } from "@/lib/api";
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
  appointment: { reference: string; startsAt: string; status: string } | null;
  proposedStartsAt: string | null;
}

export function RequestsPanel() {
  const tOps = useTranslations("ops");
  const tStaff = useTranslations("staff");
  const tCommon = useTranslations("common");
  const tBooking = useTranslations("booking");
  const locale = useLocale();
  const [requests, setRequests] = useState<QueueRequest[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [offerFor, setOfferFor] = useState<string | null>(null);
  const [offerDate, setOfferDate] = useState("");
  const [offerTime, setOfferTime] = useState("");
  const [offerNote, setOfferNote] = useState("");
  const [offerSlots, setOfferSlots] = useState<{ startsAt: string; available: boolean }[] | null>(null);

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

  useEffect(() => {
    const request = requests?.find((item) => item.id === offerFor);
    if (!request?.doctor || !request.service || !offerDate) return;
    let cancelled = false;
    apiFetch<{ slots: { startsAt: string; available: boolean }[] }>(
      `/api/availability?doctorId=${encodeURIComponent(request.doctor.id)}&serviceId=${encodeURIComponent(request.service.id)}&date=${encodeURIComponent(offerDate)}`,
    ).then((result) => {
      if (!cancelled) setOfferSlots(result.slots);
    }).catch(() => {
      if (!cancelled) setOfferSlots([]);
    });
    return () => { cancelled = true; };
  }, [offerFor, offerDate, requests]);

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

  async function offerReschedule(id: string) {
    if (!offerDate || !offerTime) return;
    setBusyId(id);
    try {
      await apiFetch(`/api/booking-requests/${id}/offer-reschedule`, {
        method: "POST", headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          startsAt: `${offerDate}T${offerTime}:00.000Z`,
          ...(offerNote.trim() ? { staffNote: offerNote.trim() } : {}),
        }),
      });
      toast.success(tOps("rescheduleOfferSent"));
      setOfferFor(null);
      setOfferNote("");
      await reload();
    } catch (error) {
      const message = error instanceof ApiError && typeof (error.body as { message?: unknown })?.message === "string"
        ? (error.body as { message: string }).message : tCommon("error");
      toast.error(message);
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
                    {r.appointment ? `${tOps("originalAppointment")} ${r.appointment.reference} · ${new Date(r.appointment.startsAt).toLocaleString(locale === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC" })} · ` : ""}
                    {r.preferredDates.map((d) => String(d).slice(0, 10)).join(", ")}
                    {r.preferredTimes.length > 0 ? ` · ${r.preferredTimes.join(", ")}` : ""}
                    {r.patient ? ` · ${r.patient.email}` : r.guestEmail ? ` · ${r.guestEmail}` : ""}
                  </p>
                  {r.message && (
                    <p className="mt-1 text-xs italic text-[var(--muted-foreground)]">
                      “{r.message}”
                    </p>
                  )}
                  {r.proposedStartsAt && (
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {tOps("proposedTime")}: {new Date(r.proposedStartsAt).toLocaleString(locale === "en" ? "en-GB" : "fr-FR", { timeZone: "UTC" })}
                    </p>
                  )}
                </div>
                <StatusBadge status={r.status} />
              </div>

              {(r.status === "OPEN" || r.status === "OFFERED") && (
                <div className="mt-3 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {r.appointment ? (
                      <Button size="sm" variant="outline" disabled={busyId === r.id}
                        onClick={() => {
                          setOfferFor(offerFor === r.id ? null : r.id);
                          setOfferDate(r.preferredDates[0]?.slice(0, 10) ?? "");
                          setOfferTime(r.preferredTimes[0] ?? "09:00");
                          setOfferSlots(null);
                        }}>
                        {tOps("proposeReschedule")}
                      </Button>
                    ) : (
                      <>
                        <Button size="sm" variant="outline" disabled={busyId === r.id}
                          onClick={() => setNoteFor(noteFor === r.id ? null : r.id)}>{tOps("offerSlot")}</Button>
                        <Button size="sm" disabled={busyId === r.id}
                          onClick={() => update(r.id, "FULFILLED")}>{tOps("fulfilled")}</Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busyId === r.id}
                      onClick={() => update(r.id, "CLOSED")}
                    >
                      {tOps("closed")}
                    </Button>
                  </div>
                  {r.appointment && offerFor === r.id && (
                    <div className="space-y-2 rounded-xl bg-[var(--accent)] p-3">
                      <p className="text-sm font-medium">{tOps("proposeReschedule")}</p>
                      <div className="flex flex-wrap gap-2">
                        <Input type="date" aria-label={tOps("proposedDate")} min={new Date().toISOString().slice(0, 10)}
                          value={offerDate} onChange={(e) => { setOfferDate(e.target.value); setOfferSlots(null); }} className="max-w-48" />
                        <Input type="time" aria-label={tOps("proposedTime")} value={offerTime}
                          onChange={(e) => setOfferTime(e.target.value)} className="max-w-36" />
                      </div>
                      {offerSlots && (
                        offerSlots.some((slot) => slot.available) ? (
                          <div className="flex flex-wrap gap-1.5">
                            {offerSlots.filter((slot) => slot.available).map((slot) => {
                              const time = slot.startsAt.slice(11, 16);
                              return <Button key={slot.startsAt} size="sm" type="button"
                                variant={offerTime === time ? "default" : "outline"}
                                onClick={() => setOfferTime(time)}>{time}</Button>;
                            })}
                          </div>
                        ) : <p className="text-xs text-[var(--muted-foreground)]">{tBooking("noSlots")}</p>
                      )}
                      <Input aria-label={tOps("noteOptional")} value={offerNote}
                        onChange={(e) => setOfferNote(e.target.value)} maxLength={1000} />
                      <Button size="sm" disabled={!offerDate || !offerTime || busyId === r.id}
                        onClick={() => offerReschedule(r.id)}>{tOps("sendProposal")}</Button>
                    </div>
                  )}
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
