"use client";

import { useTranslations } from "next-intl";
import { CalendarTabs } from "./calendar-tabs";
import type { Doctor } from "@/lib/content";
import { useAuth } from "@/lib/auth-client";

/**
 * Doctor dashboard calendar (spec §10/§26): own appointments only, filtered
 * by the doctorId from the staff session.
 */
export function DoctorCalendarWrapper({ doctors }: { doctors: Doctor[] }) {
  const tCommon = useTranslations("common");
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
    );
  }
  const doctorId = user?.staff?.doctorId;
  if (!doctorId) {
    return (
      <p className="text-sm text-[var(--muted-foreground)]">
        {tCommon("noResults")}
      </p>
    );
  }
  return <CalendarTabs doctors={doctors} />;
}