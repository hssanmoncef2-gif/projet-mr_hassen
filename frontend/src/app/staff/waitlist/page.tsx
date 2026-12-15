import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { WaitlistPanel } from "@/components/staff/waitlist-panel";
import { StaffShell } from "@/components/staff/staff-shell";

export const instant = false;

export const metadata: Metadata = { title: "Liste d'attente / Waitlist" };

export default async function WaitlistPage() {
  const t = await getTranslations("staff");
  return (
    <StaffShell>
      <h1 className="mb-4 text-2xl font-semibold tracking-tight">
        {t("waitlist")}
      </h1>
      <WaitlistPanel />
    </StaffShell>
  );
}
