"use client";

import { motion, useReducedMotion } from "motion/react";
import {
  Building2,
  PanelsTopLeft,
  Stethoscope,
  Layers3,
  UsersRound,
} from "lucide-react";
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
  const reduced = useReducedMotion();
  const icons = {
    clinic: Building2,
    landing: PanelsTopLeft,
    doctors: Stethoscope,
    catalog: Layers3,
    staff: UsersRound,
  };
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
      <div role="tablist" className="admin-nav">
        {available.map((k) => {
          const Icon = icons[k];
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
            >
              {tab === k && (
                <motion.span
                  layoutId="admin-active"
                  className="admin-active"
                  transition={
                    reduced
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 380, damping: 32 }
                  }
                />
              )}
              <Icon size={19} />
              {labels[k]}
            </button>
          );
        })}
      </div>
      <div className="admin-page" key={tab}>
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
    </div>
  );
}
