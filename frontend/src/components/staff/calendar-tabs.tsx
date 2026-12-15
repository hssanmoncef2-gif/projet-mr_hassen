"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { StaffCalendar } from "@/components/staff/staff-calendar";
import { DoctorDayGrid } from "@/components/staff/doctor-day-grid";
import type { Doctor } from "@/lib/content";

/** Tab switch between the FullCalendar view and the per-doctor day grid. */
export function CalendarTabs({ doctors }: { doctors: Doctor[] }) {
  const t = useTranslations("calendar");
  const [tab, setTab] = useState<"calendar" | "perDoctor">("calendar");

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        className="surface-card inline-flex items-center gap-0.5 rounded-full p-0.5 text-sm font-medium"
      >
        {(
          [
            ["calendar", t("title")],
            ["perDoctor", t("perDoctor")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-1.5 transition-colors ${
              tab === key
                ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "calendar" ? (
        <StaffCalendar doctors={doctors} />
      ) : (
        <DoctorDayGrid doctors={doctors} />
      )}
    </div>
  );
}