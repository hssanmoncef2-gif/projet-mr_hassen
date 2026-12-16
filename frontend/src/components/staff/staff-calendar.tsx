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
  AppointmentDetailCard,
  CAL_CLASS,
  STATUS_I18N,
  calClass,
  type DetailAppointment,
  type CardAnchor,
} from "@/components/staff/appointment-detail-card";
import type { Doctor } from "@/lib/content";

/**
 * Staff calendar (spec §16 + "Ink & Brass" board redesign): FullCalendar 7
 * free core (dayGrid + timeGrid + interaction), DB-backed events rendered as
 * reference-style tinted blocks (patient name chip + time + doctor +
 * service), drag-and-drop rescheduling with conflict revert, click for the
 * floating detail card with status actions. Times are clinic-local stored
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

function patientLabel(a: ApiAppointment): string {
  return a.patient
    ? `${a.patient.firstName} ${a.patient.lastName}`
    : (a.guestFullName ?? "—");
}

function fmtHM(d: Date | null | undefined): string {
  if (!d) return "";
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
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
  const [anchor, setAnchor] = useState<CardAnchor | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const bump = useCallback(() => setReloadN((n) => n + 1), []);

  /**
   * Reference board block, adaptive to the row height: ≥60min shows the full
   * stack (saturated patient-name chip, time range, doctor, service ·
   * status); 30min blocks compress to chip + one meta line so they never
   * overflow their slot; month bars and agenda rows stay a single line.
   * The status word stays on the block so colour alone never carries status.
   */
  const renderEvent = useCallback(
    (arg: EventDisplayInfo) => {
      const p = arg.event.extendedProps as Record<string, string | null>;
      const isList = arg.view.type.startsWith("list");
      const isMonth = arg.view.type.startsWith("dayGrid");
      const status = String(p.status ?? "");
      const startMs = arg.event.start?.getTime();
      const endMs = arg.event.end?.getTime();
      const minutes =
        startMs !== undefined && endMs !== undefined
          ? Math.round((endMs - startMs) / 60_000)
          : 0;
      const inTimeGrid = !isList && !isMonth;
      const rich = inTimeGrid && minutes >= 60;
      const mid = inTimeGrid && minutes >= 30 && !rich;
      const statusLabel = tStatus(STATUS_I18N[status] ?? "pending");
      const title = `${statusLabel} · ${p.doctorName ?? ""} · ${p.serviceName ?? ""}`;
      if (!rich && !mid) {
        return (
          <div className="cal-block cal-block-inline" title={title}>
            <span className="cal-block-name">{p.patientName}</span>
            {!isList && <span className="cal-block-time">{arg.timeText}</span>}
          </div>
        );
      }
      const range = arg.event.end
        ? `${fmtHM(arg.event.start)} – ${fmtHM(arg.event.end)}`
        : arg.timeText;
      if (mid) {
        const meta = [range, p.doctorName, p.serviceName, statusLabel]
          .filter(Boolean)
          .join(" · ");
        return (
          <div className="cal-block" title={title}>
            <span className="cal-block-name">{p.patientName}</span>
            <span className="cal-block-svc">{meta}</span>
          </div>
        );
      }
      return (
        <div className="cal-block" title={title}>
          <span className="cal-block-name">{p.patientName}</span>
          <span className="cal-block-time">{range}</span>
          <span className="cal-block-doc">{p.doctorName}</span>
          <span className="cal-block-svc">
            {p.serviceName} · {statusLabel}
          </span>
        </div>
      );
    },
    [tStatus],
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
    setSelectedId(arg.event.id);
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
    setAnchor({ x: arg.jsEvent.clientX, y: arg.jsEvent.clientY });
  }

  function closeCard() {
    setSelected(null);
    setAnchor(null);
    setSelectedId(null);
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
          eventClass={(arg) =>
            arg.event.id === selectedId
              ? "cursor-pointer cal-ev-selected"
              : "cursor-pointer"
          }
          eventContent={renderEvent}
          dayHeaderFormat={{ weekday: "long", day: "numeric", month: "short" }}
          slotDuration="00:30:00"
          slotMinTime="06:00:00"
          slotMaxTime="22:00:00"
        />
      </div>

      <AppointmentDetailCard
        key={selected?.id ?? "none"}
        appointment={selected}
        anchor={anchor}
        onOpenChange={(open) => {
          if (!open) closeCard();
        }}
        onChanged={bump}
      />
    </div>
  );
}
