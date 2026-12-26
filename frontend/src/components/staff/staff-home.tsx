"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Inbox,
  Hourglass,
  Users,
  ScrollText,
  BarChart3,
  Settings,
  type LucideIcon,
} from "lucide-react";
import { useAuth, authHeaders } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";
import { StatusBadge } from "@/components/status-badge";

/**
 * Staff overview: welcome, today's agenda (permission-gated) and
 * permission-filtered workspace shortcuts. Queues live on linked pages.
 */

const CARDS: Array<{
  href: string;
  labelKey:
    | "calendar"
    | "approvals"
    | "requests"
    | "waitlist"
    | "patients"
    | "audit"
    | "analytics"
    | "admin";
  icon: LucideIcon;
  perms?: string[];
}> = [
  { href: "/staff/calendar", labelKey: "calendar", icon: CalendarDays, perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/approvals", labelKey: "approvals", icon: ClipboardCheck, perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/requests", labelKey: "requests", icon: Inbox, perms: ["REQUESTS_MANAGE"] },
  { href: "/staff/waitlist", labelKey: "waitlist", icon: Hourglass, perms: ["WAITLIST_MANAGE"] },
  { href: "/staff/patients", labelKey: "patients", icon: Users, perms: ["PATIENTS_MANAGE"] },
  { href: "/staff/audit", labelKey: "audit", icon: ScrollText, perms: ["AUDIT_VIEW"] },
  { href: "/staff/analytics", labelKey: "analytics", icon: BarChart3, perms: ["ANALYTICS_VIEW"] },
  {
    href: "/admin",
    labelKey: "admin",
    icon: Settings,
    perms: [
      "SETTINGS_MANAGE",
      "STAFF_MANAGE",
      "ROLES_MANAGE",
      "DOCTORS_MANAGE",
      "SERVICES_MANAGE",
      "LANDING_MANAGE",
    ],
  },
];

interface TodayAppointment {
  id: string;
  startsAt: string;
  status: string;
  patient: { firstName: string; lastName: string } | null;
  guestFullName: string | null;
  doctor: { firstName: string; lastName: string };
}

function useTodayAppointments(enabled: boolean, doctorId?: string | null) {
  const [items, setItems] = useState<TodayAppointment[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    // backend `to` filter is exclusive (< toT00:00Z) → range needs +1 day
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    apiFetch<{ items: TodayAppointment[] }>(
      `/api/appointments?from=${today}&to=${tomorrow}&pageSize=200${doctorId ? "&doctorId=" + encodeURIComponent(doctorId) : ""}`,
      { headers: authHeaders() },
    )
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
  }, [enabled, doctorId]);
  return items;
}

export function StaffHome() {
  const t = useTranslations("staff");
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const { user, hasPermission } = useAuth();
  const canManage = hasPermission("APPOINTMENTS_MANAGE");
  const today = useTodayAppointments(canManage, user?.staff?.doctorId);

  if (!user?.staff) return null;

  const visible = CARDS.filter(
    (c) => !c.perms || c.perms.some((p) => hasPermission(p)),
  );

  const dayName = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());

  const pending = (today ?? []).filter((a) => a.status === "PENDING");
  const confirmed = (today ?? []).filter((a) => a.status === "CONFIRMED");
  const completed = (today ?? []).filter((a) => a.status === "COMPLETED");
  const sorted = [...(today ?? [])].sort((a, b) =>
    a.startsAt.localeCompare(b.startsAt),
  );

  const stats = [
    { label: t("todayTitle"), value: (today ?? []).length, icon: CalendarDays },
    { label: tStatus("confirmed"), value: confirmed.length, icon: CheckCircle2 },
    { label: tStatus("pending"), value: pending.length, icon: Clock3 },
    { label: tStatus("completed"), value: completed.length, icon: Hourglass },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight">
          {t("welcome", { name: user.firstName })}
        </h1>
        <p className="mt-1 text-sm capitalize text-[var(--muted-foreground)]">
          {dayName}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {canManage && (
        <section className="surface-card rounded-xl p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-lg font-bold tracking-tight">{t("todayTitle")}</h2>
            <Link
              href={user.staff.doctorId ? "/doctor" : "/staff/calendar"}
              className="text-sm font-medium text-[var(--primary)] hover:underline"
            >
              {t("calendar")}
            </Link>
          </div>
          {today === null ? (
            <p className="mt-4 text-sm text-[var(--muted-foreground)]">…</p>
          ) : sorted.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--muted-foreground)]">
              {t("todayEmpty")}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[var(--border)]">
              {sorted.slice(0, 6).map((a) => {
                const time = new Intl.DateTimeFormat(
                  locale === "fr" ? "fr-FR" : "en-GB",
                  { hour: "2-digit", minute: "2-digit", timeZone: "UTC" },
                ).format(new Date(a.startsAt));
                const name = a.patient
                  ? `${a.patient.firstName} ${a.patient.lastName}`
                  : (a.guestFullName ?? "—");
                return (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-4 py-2.5"
                  >
                    <span className="text-sm tabular-nums font-semibold text-[var(--muted-foreground)]">
                      {time}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {name}
                    </span>
                    <span className="hidden truncate text-sm text-[var(--muted-foreground)] sm:block">
                      Dr {a.doctor.firstName} {a.doctor.lastName}
                    </span>
                    <StatusBadge status={a.status} />
                  </li>
                );
              })}
            </ul>
          )}
          {pending.length > 0 && (
            <p className="mt-4 text-sm text-[var(--warning)]">
              {pending.length} · {t("pendingTitle")}
            </p>
          )}
        </section>
        )}

        <div className="workspace-grid grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-2">
          {stats.map((s) => (
            <div key={s.label} className="surface-card rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="eyebrow">{s.label}</span>
                <s.icon className="size-6 text-[var(--primary)]" aria-hidden />
              </div>
              <p className="font-display mt-3 text-4xl font-bold tabular-nums tracking-tight">
                {s.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="workspace-grid grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => (
          <Link
            key={c.href}
            href={c.labelKey === "calendar" && user.staff?.doctorId ? "/doctor" : c.href}
            className="surface-card flex items-center gap-3 rounded-xl p-4 text-sm font-medium lift hover:border-[var(--primary)] hover:text-[var(--primary)]"
          >
            <c.icon className="size-4 shrink-0 text-[var(--primary)]" aria-hidden />
            {t(c.labelKey)}
          </Link>
        ))}
      </div>
    </div>
  );
}
