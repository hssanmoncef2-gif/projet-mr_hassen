"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAuth } from "@/lib/auth-client";

/**
 * Staff overview: welcome + permission-filtered workspace cards.
 * The actual queues/calendars live on the linked pages (4.8–4.12).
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
  perms?: string[];
}> = [
  { href: "/staff/calendar", labelKey: "calendar", perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/approvals", labelKey: "approvals", perms: ["APPOINTMENTS_MANAGE"] },
  { href: "/staff/requests", labelKey: "requests", perms: ["REQUESTS_MANAGE"] },
  { href: "/staff/waitlist", labelKey: "waitlist", perms: ["WAITLIST_MANAGE"] },
  { href: "/staff/patients", labelKey: "patients", perms: ["PATIENTS_MANAGE"] },
  { href: "/staff/audit", labelKey: "audit", perms: ["AUDIT_VIEW"] },
  { href: "/staff/analytics", labelKey: "analytics", perms: ["ANALYTICS_VIEW"] },
  {
    href: "/admin",
    labelKey: "admin",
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

export function StaffHome() {
  const t = useTranslations("staff");
  const { user, hasPermission } = useAuth();
  if (!user?.staff) return null;

  const visible = CARDS.filter(
    (c) => !c.perms || c.perms.some((p) => hasPermission(p)),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("welcome", { name: user.firstName })}
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          {t("overviewText")}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => (
          <Link
            key={c.href}
            href={c.href}
            className="glass-panel rounded-2xl p-5 transition-transform hover:-translate-y-0.5"
          >
            <span className="font-medium">{t(c.labelKey)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}