"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";
import type { Doctor } from "@/lib/content";

type DayOff = { id: string; date: string };

export function DoctorDaysOff({ doctors, date, lockedId }: { doctors: Doctor[]; date: string; lockedId?: string | null }) {
  const t = useTranslations("calendar");
  const [doctorId, setDoctorId] = useState(lockedId || doctors[0]?.id || "");
  const [days, setDays] = useState<DayOff[]>([]);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const selectedDoctor = lockedId || doctorId;

  useEffect(() => {
    if (!selectedDoctor || !date) return;
    let cancelled = false;
    apiFetch<DayOff[]>(`/api/doctor-days-off?doctorId=${encodeURIComponent(selectedDoctor)}&from=${date}&to=${date}`, { headers: authHeaders() })
      .then((result) => { if (!cancelled) setDays(result); })
      .catch(() => { if (!cancelled) setDays([]); });
    return () => { cancelled = true; };
  }, [selectedDoctor, date, revision]);

  async function save() {
    if (!selectedDoctor || !date) return;
    setBusy(true);
    try {
      await apiFetch("/api/doctor-days-off", { method: "POST", headers: { ...authHeaders(), "Content-Type": "application/json" }, body: JSON.stringify({ doctorId: selectedDoctor, date }) });
      toast.success(t("dayOffSaved"));
      setRevision((n) => n + 1);
    } catch {
      toast.error(t("dayOffConflict"));
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/doctor-days-off/${id}`, { method: "DELETE", headers: authHeaders() });
      toast.success(t("dayOffRemoved"));
      setRevision((n) => n + 1);
    } catch { toast.error(t("dayOffError")); }
    finally { setBusy(false); }
  }

  if (!selectedDoctor) return null;
  return <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-3 text-sm">
    <strong>{t("dayOff")}</strong>
    {!lockedId && <select aria-label={t("allDoctors")} className="rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
      {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>Dr. {doctor.firstName} {doctor.lastName}</option>)}
    </select>}
    <span>{date}</span>
    {days.length ? <><span>{t("dayOffMarked")}</span><button disabled={busy} className="rounded-lg border border-[var(--border)] px-3 py-2" onClick={() => void remove(days[0].id)}>{t("removeDayOff")}</button></> :
      <button disabled={busy} className="rounded-lg bg-[var(--primary)] px-3 py-2 font-semibold text-white disabled:opacity-50" onClick={() => void save()}>{t("markDayOff")}</button>}
  </div>;
}
