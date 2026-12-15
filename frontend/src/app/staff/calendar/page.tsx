import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CalendarTabs } from "@/components/staff/calendar-tabs";
import { StaffShell } from "@/components/staff/staff-shell";
import { apiGetSafe, type Doctor } from "@/lib/content";

export const instant = false;

export const metadata: Metadata = { title: "Agenda / Calendar" };

export default async function StaffCalendarPage() {
  const t = await getTranslations("calendar");
  const doctors = await apiGetSafe<Doctor[]>("/api/doctors");

  return (
    <StaffShell>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {t("title")}
      </h1>
      <CalendarTabs doctors={doctors ?? []} />
    </StaffShell>
  );
}