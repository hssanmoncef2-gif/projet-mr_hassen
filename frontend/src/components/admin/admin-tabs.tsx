"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AdminClinic } from "@/components/admin/admin-clinic";
import { AdminLanding } from "@/components/admin/admin-landing";
import { AdminDoctors } from "@/components/admin/admin-doctors";
import { AdminCatalog } from "@/components/admin/admin-catalog";
import { AdminStaff } from "@/components/admin/admin-staff";
import { useAuth } from "@/lib/auth-client";
import type { Doctor, Specialty } from "@/lib/content";

/**
 * Admin dashboard (spec §21): tabbed management surfaces, each shown only
 * when the session has the matching permission. Backend enforces the same.
 */

type TabKey = "clinic" | "landing" | "doctors" | "catalog" | "staff";

const TAB_PERMS: Record<TabKey, string[]> = {
  clinic: ["SETTINGS_MANAGE"],
  landing: ["LANDING_MANAGE"],
  doctors: ["DOCTORS_MANAGE", "SCHEDULES_MANAGE"],
  catalog: ["SERVICES_MANAGE"],
  staff: ["STAFF_MANAGE", "ROLES_MANAGE"],
};

export function AdminTabs({
  doctors,
  specialties,
}: {
  doctors: Doctor[];
  specialties: Specialty[];
}) {
  const t = useTranslations("admin");
  const { hasPermission } = useAuth();
  const available = (Object.keys(TAB_PERMS) as TabKey[]).filter((k) =>
    TAB_PERMS[k].some((p) => hasPermission(p)),
  );
  const [tab, setTab] = useState<TabKey | null>(available[0] ?? null);

  const labels: Record<TabKey, string> = {
    clinic: t("clinic"),
    landing: t("landing"),
    doctors: t("doctorsTab"),
    catalog: t("catalog"),
    staff: t("staffTab"),
  };

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        className="surface-card inline-flex flex-wrap items-center gap-0.5 rounded-full p-0.5 text-sm font-medium"
      >
        {available.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`rounded-full px-4 py-1.5 transition-colors ${
              tab === k
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {labels[k]}
          </button>
        ))}
      </div>

      {tab === "clinic" && <AdminClinic />}
      {tab === "landing" && <AdminLanding />}
      {tab === "doctors" && <AdminDoctors specialties={specialties} />}
      {tab === "catalog" && <AdminCatalog specialties={specialties} />}
      {tab === "staff" && (
        <AdminStaff
          doctors={doctors.map((d) => ({
            id: d.id,
            firstName: d.firstName,
            lastName: d.lastName,
          }))}
        />
      )}
    </div>
  );
}