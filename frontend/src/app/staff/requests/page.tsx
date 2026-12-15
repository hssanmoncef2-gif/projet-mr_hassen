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
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {t("requests")}
      </h1>
      <RequestsPanel />
    </StaffShell>
  );
}
