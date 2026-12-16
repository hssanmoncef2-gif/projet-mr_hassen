import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequestsPanel } from "@/components/staff/requests-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Demandes / Requests" };

export default async function RequestsPage() {
  const t = await getTranslations("staff");
  return (
    <StaffShell>
      <h1 className="font-display mb-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {t("requests")}
      </h1>
      <RequestsPanel />
    </StaffShell>
  );
}
