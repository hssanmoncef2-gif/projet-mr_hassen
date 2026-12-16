"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import FullCalendar from "@fullcalendar/react";
import type {
  EventClickInfo,
  EventDisplayInfo,
  EventDropInfo,
  EventInput,
  EventSourceFuncInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import listPlugin from "@fullcalendar/react/list";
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

/** Vivid gradient chip per status (see .cal-ev-* in globals.css). */
const CAL_CLASS: Record<string, string> = {
  PENDING: "cal-ev-pending",
  CONFIRMED: "cal-ev-confirmed",
  COMPLETED: "cal-ev-completed",
  CANCELLED: "cal-ev-cancelled",
  REJECTED: "cal-ev-rejected",
  NO_SHOW: "cal-ev-noshow",
};

const STATUS_I18N: Record<string, string> = {
  PENDING: "pending",
  CONFIRMED: "confirmed",
  COMPLETED: "completed",
  CANCELLED: "cancelled",
  REJECTED: "rejected",
  NO_SHOW: "noShow",
};

/** Doctor accent dots — stable per position in the doctors list. */
const DOC_HUES = [
  "#1f3fbf",
  "#12a594",
  "#7c5cd6",
  "#e2573a",
  "#2f9e6e",
  "#2b6cb0",
  "#d9921c",
  "#c4336b",
];

function calClass(status: string): string {
  return `cal-ev ${CAL_CLASS[status] ?? CAL_CLASS.PENDING}`;
}

/** True below md breakpoint — drives the mobile agenda view. */
function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return mobile;
}

const STATUS_BAR: Record<string, string> = {
  PENDING: "var(--status-pending-bar)",
  CONFIRMED: "var(--status-confirmed-bar)",
  COMPLETED: "var(--status-completed-bar)",
  CANCELLED: "var(--status-cancelled-bar)",
  REJECTED: "var(--status-rejected-bar)",
  NO_SHOW: "var(--status-noshow-bar)",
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
  const tStatus = useTranslations("status");
  const locale = useLocale();
  const isMobile = useIsMobile();
  const [doctorFilter, setDoctorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [reloadN, setReloadN] = useState(0);
  const [selected, setSelected] = useState<DetailAppointment | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const bump = useCallback(() => setReloadN((n) => n + 1), []);

  const docColor = useCallback(
    (id: string) => {
      const i = doctors.findIndex((d) => d.id === id);
      return DOC_HUES[(i < 0 ? 0 : i) % DOC_HUES.length];
    },
    [doctors],
  );

  /**
   * Rich chip: time + patient (+ status word when tall), and for tall
   * timeGrid events a second meta line with doctor · service (.cal-chip-col).
   */
  const renderEvent = useCallback(
    (arg: EventDisplayInfo) => {
      const p = arg.event.extendedProps as Record<string, string | null>;
      const dot = p.doctorId ? docColor(p.doctorId) : undefined;
      const isList = arg.view.type.startsWith("list");
      const isMonth = arg.view.type.startsWith("dayGrid");
      const status = String(p.status ?? "");
      // Show the status word when the block is tall enough to stay readable;
      // it is always exposed via title for assistive tech / hover.
      const startMs = arg.event.start?.getTime();
      const endMs = arg.event.end?.getTime();
      const minutes =
        startMs !== undefined && endMs !== undefined
          ? Math.round((endMs - startMs) / 60_000)
          : 0;
      const tall = minutes >= 60;
      // Two-line layout only where there is vertical room (timeGrid, ≥60min);
      // month bars and agenda rows stay single-line. Line 1 = time + patient;
      // line 2 = status · doctor · service (status first so it never truncates
      // away — color alone must not carry status).
      const twoLine = tall && !isList && !isMonth;
      const statusLabel = tStatus(STATUS_I18N[status] ?? "pending");
      const title = `${statusLabel} · ${p.doctorName ?? ""} · ${p.serviceName ?? ""}`;
      const initials = (p.patientName ?? "")
        .split(" ")
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase();
      const line1 = (
        <>
          {dot && (
            <span className="cal-dot h-1.5 w-1.5" style={{ background: dot }} />
          )}
          {!isList && <span className="cal-chip-time">{arg.timeText}</span>}
          <span className="cal-chip-name">{p.patientName}</span>
          {!twoLine && tall && (
            <span className="cal-chip-status">{statusLabel}</span>
          )}
        </>
      );
      if (twoLine) {
        const meta = [statusLabel, p.doctorName, p.serviceName]
          .filter(Boolean)
          .join(" · ");
        return (
          <div className="cal-chip-rich" title={title}>
            <span
              aria-hidden
              className="cal-chip-avatar"
              style={dot ? { background: dot } : undefined}
            >
              {initials || "?"}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="flex min-w-0 items-center gap-1.5">{line1}</span>
              <span className="cal-chip-meta">{meta}</span>
            </span>
          </div>
        );
      }
      return (
        <div className="cal-chip" title={title}>
          {line1}
        </div>
      );
    },
    [docColor, tStatus],
  );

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
      if (statusFilter) params.set("status", statusFilter);
      const res = await apiFetch<{ items: ApiAppointment[] }>(
        `/api/appointments?${params.toString()}`,
        { headers: authHeaders() },
      );
      return res.items.map((a) => {
        return {
          id: a.id,
          title: patientLabel(a),
          start: a.startsAt,
          end: a.endsAt,
          className: calClass(a.status),
          extendedProps: {
            doctorId: a.doctor.id,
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
    [doctorFilter, locale, lockedDoctorId, statusFilter],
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
      {!lockedDoctorId && (
        <div
          className="flex flex-wrap items-end gap-x-4 gap-y-2"
          role="group"
          aria-label={t("filters")}
        >
          <div className="flex flex-col gap-1">
            <span
              id="cal-filter-doctor"
              className="text-xs font-medium text-[var(--muted-foreground)]"
            >
              {t("filterDoctor")}
            </span>
            <Select
              value={doctorFilter || "all"}
              onValueChange={(v) => {
                setDoctorFilter(v === "all" ? "" : String(v ?? ""));
                bump();
              }}
            >
              <SelectTrigger
                className="w-56"
                aria-labelledby="cal-filter-doctor"
              >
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
          <div className="flex flex-col gap-1">
            <span
              id="cal-filter-status"
              className="text-xs font-medium text-[var(--muted-foreground)]"
            >
              {t("filterStatus")}
            </span>
            <Select
              value={statusFilter || "all"}
              onValueChange={(v) => {
                setStatusFilter(v === "all" ? "" : String(v ?? ""));
                bump();
              }}
            >
              <SelectTrigger
                className="w-44"
                aria-labelledby="cal-filter-status"
              >
                <SelectValue placeholder={t("allStatuses")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allStatuses")}</SelectItem>
                {Object.keys(CAL_CLASS).map((s) => (
                  <SelectItem key={s} value={s}>
                    {tStatus(STATUS_I18N[s])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <div className="carevia-calendar surface-card rounded-2xl p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--muted-foreground)]">
          {Object.keys(CAL_CLASS).map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span
                className="cal-dot h-2.5 w-2.5"
                style={{ background: STATUS_BAR[s] }}
              />
              {tStatus(STATUS_I18N[s])}
            </span>
          ))}
          {!lockedDoctorId && doctors.length > 0 && (
            <>
              <span className="hidden h-3.5 w-px bg-[var(--border)] sm:inline-block" />
              {doctors.map((d, i) => (
                <span key={d.id} className="inline-flex items-center gap-1.5">
                  <span
                    className="cal-dot h-2.5 w-2.5"
                    style={{ background: DOC_HUES[i % DOC_HUES.length] }}
                  />
                  Dr. {d.firstName} {d.lastName}
                </span>
              ))}
            </>
          )}
        </div>
        <FullCalendar
          key={`${lockedDoctorId ?? doctorFilter}|${statusFilter}|${reloadN}|${isMobile ? "m" : "d"}`}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView={isMobile ? "listWeek" : "timeGridWeek"}
          locale={locale === "en" ? undefined : frLocale}
          timeZone="UTC"
          headerToolbar={{
            left: "prev,next,today",
            center: "title",
            right: isMobile ? "" : "dayGridMonth,timeGridWeek,timeGridDay",
          }}
          height="auto"
          nowIndicator
          editable
          eventDrop={onEventDrop}
          eventClick={onEventClick}
          events={eventsSource}
          eventClass="cursor-pointer"
          eventContent={renderEvent}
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
