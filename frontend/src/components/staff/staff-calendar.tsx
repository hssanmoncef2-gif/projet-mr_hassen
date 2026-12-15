"use client";

import { useCallback, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import FullCalendar from "@fullcalendar/react";
import type {
  EventClickInfo,
  EventDropInfo,
  EventInput,
  EventSourceFuncInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import frLocale from "@fullcalendar/react/locales/fr";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ApiError, apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";
import {
  AppointmentDetailDialog,
  type DetailAppointment,
} from "@/components/staff/appointment-detail-dialog";
import type { Doctor } from "@/lib/content";

/**
 * Staff calendar (spec §16): FullCalendar 7 free core (dayGrid + timeGrid +
 * interaction), DB-backed events, drag-and-drop rescheduling with conflict
 * revert, click-for-details + status actions. Times are clinic-local stored
 * UTC-naive → timeZone: "UTC" renders wall-clock times as-is.
 */

interface ApiAppointment {
  id: string;
  reference: string;
  status: string;
  startsAt: string;
  endsAt: string;
  doctor: { id: string; firstName: string; lastName: string };
  service: { id: string; nameFr: string; nameEn: string };
  patient: { firstName: string; lastName: string } | null;
  guestFullName: string | null;
  guestEmail: string | null;
}

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  PENDING: { bg: "var(--status-pending-bg)", fg: "var(--status-pending)" },
  CONFIRMED: { bg: "var(--status-confirmed-bg)", fg: "var(--status-confirmed)" },
  COMPLETED: { bg: "var(--status-completed-bg)", fg: "var(--status-completed)" },
  CANCELLED: { bg: "var(--status-cancelled-bg)", fg: "var(--status-cancelled)" },
  REJECTED: { bg: "var(--status-rejected-bg)", fg: "var(--status-rejected)" },
  NO_SHOW: { bg: "var(--status-noshow-bg)", fg: "var(--status-noshow)" },
};

function patientLabel(a: ApiAppointment): string {
  return a.patient
    ? `${a.patient.firstName} ${a.patient.lastName}`
    : (a.guestFullName ?? "—");
}

export function StaffCalendar({
  doctors,
  lockedDoctorId,
}: {
  doctors: Doctor[];
  /** Doctor dashboard: force the calendar to this doctor, hide the filter. */
  lockedDoctorId?: string;
}) {
  const t = useTranslations("calendar");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [doctorFilter, setDoctorFilter] = useState("");
  const [reloadN, setReloadN] = useState(0);
  const [selected, setSelected] = useState<DetailAppointment | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const bump = useCallback(() => setReloadN((n) => n + 1), []);

  const fetchEvents = useCallback(
    async (info: EventSourceFuncInfo): Promise<EventInput[]> => {
      const { startStr, endStr } = info;
      // backend `to` filter is exclusive (< toT00:00Z) → add one day
      const to = new Date(new Date(endStr).getTime() + 86_400_000)
        .toISOString()
        .slice(0, 10);
      const params = new URLSearchParams({
        from: startStr.slice(0, 10),
        to,
        pageSize: "500",
      });
      const filterId = lockedDoctorId || doctorFilter;
      if (filterId) params.set("doctorId", filterId);
      const res = await apiFetch<{ items: ApiAppointment[] }>(
        `/api/appointments?${params.toString()}`,
        { headers: authHeaders() },
      );
      return res.items.map((a) => {
        const style = STATUS_STYLE[a.status] ?? STATUS_STYLE.PENDING;
        return {
          id: a.id,
          title: patientLabel(a),
          start: a.startsAt,
          end: a.endsAt,
          backgroundColor: style.bg,
          borderColor: style.fg,
          textColor: style.fg,
          extendedProps: {
            status: a.status,
            reference: a.reference,
            doctorName: `Dr. ${a.doctor.firstName} ${a.doctor.lastName}`,
            serviceName: locale === "en" ? a.service.nameEn : a.service.nameFr,
            patientName: patientLabel(a),
            guestEmail: a.guestEmail,
          },
        };
      });
    },
    [doctorFilter, locale, lockedDoctorId],
  );

  const eventsSource = useCallback(
    async (info: EventSourceFuncInfo): Promise<EventInput[]> => {
      try {
        return await fetchEvents(info);
      } catch {
        toast.error(t("loadError"));
        return [];
      }
    },
    [fetchEvents, t],
  );

  async function onEventDrop(arg: EventDropInfo) {
    const ev = arg.event;
    try {
      await apiFetch(`/api/appointments/${ev.id}/reschedule`, {
        method: "PATCH",
        headers: { ...authHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ startsAt: ev.start?.toISOString() }),
      });
      toast.success(t("rescheduled"));
      bump();
    } catch (err) {
      arg.revert();
      toast.error(
        err instanceof ApiError && err.status === 409
          ? t("rescheduleError")
          : tCommon("error"),
      );
    }
  }

  function onEventClick(arg: EventClickInfo) {
    const p = arg.event.extendedProps as Record<string, string | null>;
    setSelected({
      id: arg.event.id,
      reference: String(p.reference ?? ""),
      status: String(p.status ?? ""),
      startsAt: arg.event.start?.toISOString() ?? "",
      endsAt: arg.event.end?.toISOString() ?? "",
      doctorName: String(p.doctorName ?? ""),
      serviceName: String(p.serviceName ?? ""),
      patientName: String(p.patientName ?? ""),
      guestEmail: p.guestEmail ?? null,
    });
    setDialogOpen(true);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {!lockedDoctorId && (
        <div className="w-64">
          <Select
            value={doctorFilter || "all"}
            onValueChange={(v) => {
              setDoctorFilter(v === "all" ? "" : String(v ?? ""));
              bump();
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={t("allDoctors")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allDoctors")}</SelectItem>
              {doctors.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  Dr. {d.firstName} {d.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        )}
        <p className="text-xs text-[var(--muted-foreground)]">
          {t("noAppointments")}
        </p>
      </div>

      <div className="glass-panel rounded-2xl p-3 sm:p-4">
        <FullCalendar
          key={`${lockedDoctorId ?? doctorFilter}|${reloadN}`}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          initialView="timeGridWeek"
          locale={locale === "en" ? undefined : frLocale}
          timeZone="UTC"
          headerToolbar={{
            left: "prev,next,today",
            center: "title",
            right: "dayGridMonth,timeGridWeek,timeGridDay",
          }}
          height="auto"
          nowIndicator
          editable
          eventDrop={onEventDrop}
          eventClick={onEventClick}
          events={eventsSource}
          eventClass="cursor-pointer !text-xs"
          slotMinTime="06:00:00"
          slotMaxTime="22:00:00"
        />
      </div>

      <AppointmentDetailDialog
        appointment={selected}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onChanged={bump}
      />
    </div>
  );
}