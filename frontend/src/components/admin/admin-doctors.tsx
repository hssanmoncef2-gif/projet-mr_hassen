"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";
import { pick, type Specialty } from "@/lib/content";

/**
 * Admin → doctors tab (spec §21): doctor CRUD + weekly schedule editing +
 * schedule exceptions. SCHEDULES_MANAGE guards schedule writes.
 */

interface ManageDoctor {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  bioFr: string | null;
  bioEn: string | null;
  isActive: boolean;
  specialties: Array<{ id: string; slug: string; nameFr: string; nameEn: string }>;
}

interface WeeklyDay {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  breakStartMinute: number | null;
  breakEndMinute: number | null;
}

interface ScheduleException {
  id: string;
  type: string;
  startDate: string;
  endDate: string;
  startMinute: number | null;
  endMinute: number | null;
  note: string | null;
  doctorId: string | null;
}

interface FullSchedule {
  doctor: { id: string; firstName: string; lastName: string };
  weeklySchedules: WeeklyDay[];
  scheduleExceptions: ScheduleException[];
  durations: Array<{ service: { nameFr: string; nameEn: string }; durationMin?: number }>;
}

function minuteToTime(m: number | null): string {
  if (m == null) return "";
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}
function timeToMinute(v: string): number | null {
  if (!v) return null;
  const [h, m] = v.split(":").map(Number);
  return h * 60 + m;
}

const emptyDoctor = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  bioFr: "",
  bioEn: "",
  isActive: true,
  specialtyIds: [] as string[],
};

export function AdminDoctors({ specialties }: { specialties: Specialty[] }) {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const locale: "fr" | "en" = useLocale() === "en" ? "en" : "fr";
  const [doctors, setDoctors] = useState<ManageDoctor[] | null>(null);
  const [form, setForm] = useState<typeof emptyDoctor | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [schedFor, setSchedFor] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<FullSchedule | null>(null);
  const [excForm, setExcForm] = useState({
    type: "HOLIDAY",
    startDate: "",
    endDate: "",
    startMinute: "",
    endMinute: "",
    note: "",
  });

  const reload = useCallback(
    () =>
      apiFetch<ManageDoctor[]>("/api/doctors/manage", {
        headers: authHeaders(),
      }).then(setDoctors),
    [],
  );

  useEffect(() => {
    let cancelled = false;
    reload().catch(() => {
      if (!cancelled) setDoctors([]);
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const loadSchedule = useCallback((id: string) => {
    return apiFetch<FullSchedule>(`/api/doctors/${id}/schedule`, {
      headers: authHeaders(),
    }).then(setSchedule);
  }, []);

  useEffect(() => {
    if (!schedFor) return;
    let cancelled = false;
    loadSchedule(schedFor).catch(() => {
      if (!cancelled) setSchedule(null);
    });
    return () => {
      cancelled = true;
    };
  }, [schedFor, loadSchedule]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setBusy(true);
    try {
      const body = {
        firstName: form.firstName,
        lastName: form.lastName,
        email: form.email || undefined,
        phone: form.phone || undefined,
        bioFr: form.bioFr || undefined,
        bioEn: form.bioEn || undefined,
        isActive: form.isActive,
        specialtyIds: form.specialtyIds,
      };
      if (editId) {
        await apiFetch(`/api/doctors/${editId}`, {
          method: "PATCH",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch("/api/doctors", {
          method: "POST",
          headers: { ...authHeaders(), "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      toast.success(t("saved"));
      setForm(null);
      setEditId(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/doctors/${id}`, { method: "DELETE", headers: authHeaders() });
      toast.success(t("deleted"));
      if (schedFor === id) setSchedFor(null);
      await reload();
    } catch {
      toast.error(tCommon("error"));
    }
  }

  async function saveWeekly(days: WeeklyDay[]) {
    if (!schedFor) return;
    setBusy(true);
    try {
      await apiFetch(`/api/doctors/${schedFor}/weekly-schedule`, {
        method: "PUT",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ days }),
      });
      toast.success(t("saved"));
      await loadSchedule(schedFor);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function addException(e: FormEvent) {
    e.preventDefault();
    if (!schedFor) return;
    setBusy(true);
    try {
      await apiFetch("/api/schedule-exceptions", {
        method: "POST",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: schedFor,
          type: excForm.type,
          startDate: excForm.startDate,
          endDate: excForm.endDate || excForm.startDate,
          startMinute: timeToMinute(excForm.startMinute),
          endMinute: timeToMinute(excForm.endMinute),
          note: excForm.note || undefined,
        }),
      });
      toast.success(t("created"));
      setExcForm({ type: "HOLIDAY", startDate: "", endDate: "", startMinute: "", endMinute: "", note: "" });
      await loadSchedule(schedFor);
    } catch {
      toast.error(tCommon("error"));
    } finally {
      setBusy(false);
    }
  }

  async function removeException(id: string) {
    if (!window.confirm(t("confirmDelete"))) return;
    try {
      await apiFetch(`/api/schedule-exceptions/${id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      toast.success(t("deleted"));
      if (schedFor) await loadSchedule(schedFor);
    } catch {
      toast.error(tCommon("error"));
    }
  }

  const dayNames = tCommon.raw("dayNames") as string[];
  // weekly schedule rows: ensure all 7 days present for editing
  const weeklyRows: WeeklyDay[] = Array.from({ length: 7 }, (_, dow) => {
    const found = schedule?.weeklySchedules.find((w) => w.dayOfWeek === dow);
    return (
      found ?? {
        dayOfWeek: dow,
        startMinute: 8 * 60,
        endMinute: 16 * 60,
        breakStartMinute: null,
        breakEndMinute: null,
      }
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" onClick={() => { setForm({ ...emptyDoctor }); setEditId(null); }}>
          {t("addDoctor")}
        </Button>
      </div>

      {form && (
        <form onSubmit={save} className="surface-card space-y-3 rounded-3xl p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dr-first">{tCommon("firstName")}</Label>
              <Input id="dr-first" value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-last">{tCommon("lastName")}</Label>
              <Input id="dr-last" value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-email">{tCommon("email")}</Label>
              <Input id="dr-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-phone">{tCommon("phone")}</Label>
              <Input id="dr-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="dr-bio-fr">Bio FR</Label>
              <Textarea id="dr-bio-fr" rows={2} value={form.bioFr} onChange={(e) => setForm({ ...form, bioFr: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-bio-en">Bio EN</Label>
              <Textarea id="dr-bio-en" rows={2} value={form.bioEn} onChange={(e) => setForm({ ...form, bioEn: e.target.value })} />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">{t("specialties")}</p>
            <div className="flex flex-wrap gap-3">
              {specialties.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <Checkbox
                    id={`dr-sp-${s.id}`}
                    checked={form.specialtyIds.includes(s.id)}
                    onCheckedChange={(v) =>
                      setForm({
                        ...form,
                        specialtyIds:
                          v === true
                            ? [...form.specialtyIds, s.id]
                            : form.specialtyIds.filter((x) => x !== s.id),
                      })
                    }
                  />
                  <Label htmlFor={`dr-sp-${s.id}`} className="font-normal text-sm">
                    {pick(s, locale, "name")}
                  </Label>
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="dr-active" checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v === true })} />
            <Label htmlFor="dr-active" className="font-normal">{t("active")}</Label>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{tCommon("save")}</Button>
            <Button type="button" variant="ghost" onClick={() => setForm(null)}>{tCommon("cancel")}</Button>
          </div>
        </form>
      )}

      {doctors === null ? (
        <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      ) : (
        <ul className="space-y-2">
          {doctors.map((d) => (
            <li key={d.id} className="rounded-2xl border border-[var(--border)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <span className="font-medium">Dr. {d.firstName} {d.lastName}</span>
                  <span className="ml-2 text-[var(--muted-foreground)]">
                    {d.specialties.map((s) => pick(s, locale, "name")).join(", ")}
                    {!d.isActive && ` · ${t("inactive")}`}
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setSchedFor(schedFor === d.id ? null : d.id)}>
                    {t("schedule")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setForm({
                        firstName: d.firstName,
                        lastName: d.lastName,
                        email: d.email ?? "",
                        phone: d.phone ?? "",
                        bioFr: d.bioFr ?? "",
                        bioEn: d.bioEn ?? "",
                        isActive: d.isActive,
                        specialtyIds: d.specialties.map((s) => s.id),
                      });
                      setEditId(d.id);
                    }}
                  >
                    {t("edit")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(d.id)}>{t("delete")}</Button>
                </div>
              </div>

              {schedFor === d.id && (
                <div className="mt-4 space-y-4 border-t border-[var(--border)] pt-4">
                  {schedule && schedule.doctor.id === schedFor ? (
                    <>
                      <div>
                        <h4 className="mb-2 text-sm font-semibold">{t("weeklySchedule")}</h4>
                        <ul className="space-y-1.5 text-sm">
                          {weeklyRows.map((w) => (
                            <li key={w.dayOfWeek} className="flex flex-wrap items-center gap-2">
                              <span className="w-24">{dayNames[w.dayOfWeek]}</span>
                              <Input
                                type="time"
                                className="w-28"
                                value={minuteToTime(w.startMinute)}
                                onChange={(e) => {
                                  if (!schedule) return;
                                  const next = weeklyRows.map((x) =>
                                    x.dayOfWeek === w.dayOfWeek
                                      ? { ...x, startMinute: timeToMinute(e.target.value) ?? x.startMinute }
                                      : x,
                                  );
                                  setSchedule({ ...schedule, weeklySchedules: next });
                                }}
                              />
                              <Input
                                type="time"
                                className="w-28"
                                value={minuteToTime(w.endMinute)}
                                onChange={(e) => {
                                  if (!schedule) return;
                                  const next = weeklyRows.map((x) =>
                                    x.dayOfWeek === w.dayOfWeek
                                      ? { ...x, endMinute: timeToMinute(e.target.value) ?? x.endMinute }
                                      : x,
                                  );
                                  setSchedule({ ...schedule, weeklySchedules: next });
                                }}
                              />
                              <span className="text-xs text-[var(--muted-foreground)]">
                                {w.breakStartMinute != null
                                  ? `pause ${minuteToTime(w.breakStartMinute)}–${minuteToTime(w.breakEndMinute)}`
                                  : ""}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <Button
                          size="sm"
                          className="mt-2"
                          disabled={busy}
                          onClick={() => saveWeekly(schedule.weeklySchedules)}
                        >
                          {tCommon("save")}
                        </Button>
                      </div>

                      <div>
                        <h4 className="mb-2 text-sm font-semibold">{t("exceptions")}</h4>
                        {schedule.scheduleExceptions.length === 0 ? (
                          <p className="text-sm text-[var(--muted-foreground)]">{tCommon("noResults")}</p>
                        ) : (
                          <ul className="space-y-1.5 text-sm">
                            {schedule.scheduleExceptions.map((x) => (
                              <li key={x.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] p-2">
                                <span>
                                  {x.type} · {String(x.startDate).slice(0, 10)} → {String(x.endDate).slice(0, 10)}
                                  {x.startMinute != null ? ` · ${minuteToTime(x.startMinute)}–${minuteToTime(x.endMinute)}` : ""}
                                  {x.note ? ` · ${x.note}` : ""}
                                  {!x.doctorId ? " (clinique)" : ""}
                                </span>
                                {x.doctorId === d.id && (
                                  <Button size="sm" variant="ghost" onClick={() => removeException(x.id)}>
                                    {t("delete")}
                                  </Button>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                        <form onSubmit={addException} className="mt-3 flex flex-wrap items-end gap-2">
                          <div className="space-y-1">
                            <Label htmlFor="ex-type">{t("type")}</Label>
                            <select
                              id="ex-type"
                              className="h-9 rounded-md border border-[var(--border)] bg-transparent px-2 text-sm"
                              value={excForm.type}
                              onChange={(e) => setExcForm({ ...excForm, type: e.target.value })}
                            >
                              {["HOLIDAY", "UNAVAILABLE", "BLOCK", "TEMP_CHANGE"].map((ty) => (
                                <option key={ty} value={ty}>{ty}</option>
                              ))}
                            </select>
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="ex-start">{t("startDate")}</Label>
                            <Input id="ex-start" type="date" required value={excForm.startDate} onChange={(e) => setExcForm({ ...excForm, startDate: e.target.value })} />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="ex-end">{t("endDate")}</Label>
                            <Input id="ex-end" type="date" value={excForm.endDate} onChange={(e) => setExcForm({ ...excForm, endDate: e.target.value })} />
                          </div>
          {(excForm.type === "BLOCK" || excForm.type === "TEMP_CHANGE") && (
                            <>
                              <div className="space-y-1">
                                <Label htmlFor="ex-sm">{t("startMinute")}</Label>
                                <Input id="ex-sm" type="time" value={excForm.startMinute} onChange={(e) => setExcForm({ ...excForm, startMinute: e.target.value })} />
                              </div>
                              <div className="space-y-1">
                                <Label htmlFor="ex-em">{t("endMinute")}</Label>
                                <Input id="ex-em" type="time" value={excForm.endMinute} onChange={(e) => setExcForm({ ...excForm, endMinute: e.target.value })} />
                              </div>
                            </>
                          )}
                          <div className="space-y-1">
                            <Label htmlFor="ex-note">{t("reason")}</Label>
                            <Input id="ex-note" value={excForm.note} onChange={(e) => setExcForm({ ...excForm, note: e.target.value })} />
                          </div>
                          <Button type="submit" size="sm" disabled={busy}>{t("addException")}</Button>
                        </form>
                      </div>

                      {schedule.durations.length > 0 && (
                        <div>
                          <h4 className="mb-2 text-sm font-semibold">{tCommon("service")}</h4>
                          <ul className="flex flex-wrap gap-2 text-xs text-[var(--muted-foreground)]">
                            {schedule.durations.map((du, i) => (
                              <li key={i} className="rounded-full border border-[var(--border)] px-2 py-1">
                                {locale === "en" ? du.service.nameEn : du.service.nameFr}
                                {du.durationMin ? ` · ${du.durationMin}min` : ""}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}