"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

/**
 * Operational analytics (spec §22): appointment counts (day/week/month),
 * doctor workload, cancellations/no-shows, patient growth, popular
 * services. Aggregated client-side from the appointments API — no
 * financial analytics (out of scope by spec).
 */

interface Appointment {
  id: string;
  status: string;
  startsAt: string;
  doctor: { id: string; firstName: string; lastName: string };
  service: { id: string; nameFr: string; nameEn: string };
}

interface Patient {
  id: string;
  createdAt: string;
}

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED", "REJECTED", "NO_SHOW"] as const;

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}
function weekKey(iso: string): string {
  const d = new Date(iso);
  const monday = new Date(d);
  monday.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}
function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export function AnalyticsPanel() {
  const t = useTranslations("analytics");
  const tCommon = useTranslations("common");
  const [period, setPeriod] = useState<7 | 30 | 90>(30);
  const [appts, setAppts] = useState<Appointment[] | null>(null);
  const [patients, setPatients] = useState<Patient[] | null>(null);
  // "now" captured outside render (react-hooks/purity)
  const [nowKey, setNowKey] = useState("");

  useEffect(() => {
    let cancelled = false;
    const today = new Date();
    const from = new Date(today.getTime() - period * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const to = new Date(today.getTime() + 86_400_000).toISOString().slice(0, 10);
    apiFetch<{ items: Appointment[] }>(
      `/api/appointments?from=${from}&to=${to}&pageSize=500`,
      { headers: authHeaders() },
    )
      .then((res) => {
        if (cancelled) return;
        setNowKey(new Date().toISOString());
        setAppts(res.items);
      })
      .catch(() => {
        if (!cancelled) setAppts([]);
      });
    apiFetch<{ items: Patient[] }>("/api/patients?pageSize=200", {
      headers: authHeaders(),
    })
      .then((res) => {
        if (!cancelled) setPatients(res.items);
      })
      .catch(() => {
        if (!cancelled) setPatients([]);
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const stats = useMemo(() => {
    if (!appts) return null;
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
    const byDay = new Map<string, number>();
    const byWeek = new Map<string, number>();
    const byMonth = new Map<string, number>();
    const byDoctor = new Map<string, number>();
    const byService = new Map<string, number>();
    for (const a of appts) {
      byStatus[a.status] = (byStatus[a.status] ?? 0) + 1;
      const d = dayKey(a.startsAt);
      byDay.set(d, (byDay.get(d) ?? 0) + 1);
      const w = weekKey(a.startsAt);
      byWeek.set(w, (byWeek.get(w) ?? 0) + 1);
      const m = monthKey(a.startsAt);
      byMonth.set(m, (byMonth.get(m) ?? 0) + 1);
      byDoctor.set(
        `${a.doctor.firstName} ${a.doctor.lastName}`,
        (byDoctor.get(`${a.doctor.firstName} ${a.doctor.lastName}`) ?? 0) + 1,
      );
      byService.set(
        a.service.nameFr,
        (byService.get(a.service.nameFr) ?? 0) + 1,
      );
    }
    const sortDesc = (m: Map<string, number>) =>
      [...m.entries()].sort((a, b) => b[1] - a[1]);
    const cutoff = nowKey
      ? new Date(nowKey).getTime() - period * 86_400_000
      : 0;
    const newPatients = (patients ?? []).filter(
      (p) => new Date(p.createdAt).getTime() >= cutoff,
    ).length;
    return {
      total: appts.length,
      byStatus,
      days: [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      weeks: [...byWeek.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      months: [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      doctors: sortDesc(byDoctor),
      services: sortDesc(byService),
      newPatients,
      totalPatients: patients?.length ?? 0,
    };
  }, [appts, patients, period, nowKey]);

  if (!stats) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
    );
  }

  const maxDay = Math.max(1, ...stats.days.map(([, c]) => c));

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        {([7, 30, 90] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`rounded-xl px-4 py-1.5 text-sm font-medium transition-colors ${
              period === p
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "border border-[var(--border)] text-[var(--muted-foreground)]"
            }`}
          >
            {p === 7 ? t("period7") : p === 30 ? t("period30") : t("period90")}
          </button>
        ))}
      </div>

      {/* totals */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(
          [
            [t("total"), stats.total, "var(--foreground)"],
            [t("confirmed"), stats.byStatus.CONFIRMED, "var(--status-confirmed)"],
            [t("pending"), stats.byStatus.PENDING, "var(--status-pending)"],
            [t("completed"), stats.byStatus.COMPLETED, "var(--status-completed)"],
            [t("cancellations"), stats.byStatus.CANCELLED, "var(--status-cancelled)"],
            [t("noShows"), stats.byStatus.NO_SHOW, "var(--status-noshow)"],
          ] as const
        ).map(([label, value, color]) => (
          <div key={label} className="surface-card rounded-2xl p-4">
            <p className="text-2xl font-semibold" style={{ color }}>
              {value}
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* daily bars */}
        <section className="surface-card rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("byDay")}</h2>
          <ul className="mt-4 space-y-1.5">
            {stats.days.map(([day, count]) => (
              <li key={day} className="flex items-center gap-2 text-xs">
                <span className="w-20 shrink-0 text-[var(--muted-foreground)]">{day.slice(5)}</span>
                <span className="h-3 rounded-sm bg-[var(--primary)]" style={{ width: `${(count / maxDay) * 70}%` }} />
                <span className="text-[var(--muted-foreground)]">{count}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* week + month */}
        <section className="surface-card rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("byWeek")} · {t("byMonth")}</h2>
          <div className="mt-4 grid grid-cols-2 gap-6 text-sm">
            <ul className="space-y-1">
              {stats.weeks.map(([week, count]) => (
                <li key={week} className="flex justify-between gap-2">
                  <span className="text-[var(--muted-foreground)]">{week}</span>
                  <span className="font-medium">{count}</span>
                </li>
              ))}
            </ul>
            <ul className="space-y-1">
              {stats.months.map(([month, count]) => (
                <li key={month} className="flex justify-between gap-2">
                  <span className="text-[var(--muted-foreground)]">{month}</span>
                  <span className="font-medium">{count}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* doctor workload */}
        <section className="surface-card rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("byDoctor")}</h2>
          <ul className="mt-4 space-y-1.5 text-sm">
            {stats.doctors.map(([name, count]) => (
              <li key={name} className="flex justify-between gap-2">
                <span>Dr. {name}</span>
                <span className="font-medium">{count}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* popular services + patient growth */}
        <section className="surface-card rounded-3xl p-6">
          <h2 className="font-display text-xl font-bold tracking-tight">{t("byService")}</h2>
          <ul className="mt-4 space-y-1.5 text-sm">
            {stats.services.slice(0, 6).map(([name, count]) => (
              <li key={name} className="flex justify-between gap-2">
                <span>{name}</span>
                <span className="font-medium">{count}</span>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-semibold">{t("patientGrowth")}</h3>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            {t("newPatients")}: <span className="font-medium text-[var(--foreground)]">{stats.newPatients}</span> ·{" "}
            {t("totalPatients")}: <span className="font-medium text-[var(--foreground)]">{stats.totalPatients}</span>
          </p>
        </section>
      </div>
    </div>
  );
}