import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ApprovalsPanel } from "@/components/staff/approvals-panel";
import { StaffShell } from "@/components/staff/staff-shell";
import { apiGetSafe, type Doctor, type Service } from "@/lib/content";

export const instant = false;

export const metadata: Metadata = { title: "Approbations / Approvals" };

export default async function ApprovalsPage() {
  const t = await getTranslations("staff");
  const [doctors, services] = await Promise.all([
    apiGetSafe<Doctor[]>("/api/doctors"),
    apiGetSafe<Service[]>("/api/services"),
  ]);
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("approvals")}
      </h1>
      <ApprovalsPanel doctors={doctors ?? []} services={services ?? []} />
    </StaffShell>
  );
}
