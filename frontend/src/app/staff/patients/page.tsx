import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PatientsPanel } from "@/components/staff/patients-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Patients" };

export default async function PatientsPage() {
  const t = await getTranslations("staff");
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("patients")}
      </h1>
      <PatientsPanel />
    </StaffShell>
  );
}
