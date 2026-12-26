import type { Metadata } from "next";
import { apiGetSafe, type Doctor } from "@/lib/content";
import { getTranslations } from "next-intl/server";
import { DoctorCalendarWrapper } from "@/components/staff/doctor-calendar-wrapper";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Mon agenda / My calendar" };

export default async function DoctorPage() {
  const t = await getTranslations("calendar");
  const doctors = await apiGetSafe<Doctor[]>("/api/doctors");
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("title")}
      </h1>
      <DoctorCalendarWrapper doctors={doctors ?? []} />
    </StaffShell>
  );
}