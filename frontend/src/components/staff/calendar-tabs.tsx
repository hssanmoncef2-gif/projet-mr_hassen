"use client";

import { Suspense, useState, type MouseEvent, type CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Search, CalendarDays } from "lucide-react";
import { normalizeSearch } from "@/lib/booking";
import { useAuth } from "@/lib/auth-client";
import type { Doctor } from "@/lib/content";
import { StatusBadge } from "@/components/status-badge";
import { StaffCalendar } from "./staff-calendar";
import {
  AppointmentDetailCard,
  calClass,
  STATUS_I18N,
  type DetailAppointment,
  type CardAnchor,
} from "./appointment-detail-card";
import {
  shiftDay,
  weekDays,
  toDetail,
  slotPosition,
  timeLabel,
  type ApiAppointment,
} from "./calendar-data";
import { useBoard } from "./use-board";
import "./board.css";

const hours = Array.from({ length: 16 }, (_, i) => i + 6);
const views = ["day", "week", "agenda", "month"] as const;
type View = (typeof views)[number];

export function CalendarTabs({ doctors }: { doctors: Doctor[] }) {
  return <Suspense><CalendarView doctors={doctors} /></Suspense>;
}

function CalendarView({ doctors }: { doctors: Doctor[] }) {
  const { user } = useAuth();
  const lockedId = user?.staff?.doctorId;
  const visible = doctors.filter((d) => !lockedId || d.id === lockedId);
  const [view, setView] = useState<View>("day");
  const reduced = useReducedMotion();
  const selected = useSearchParams().get("date");
  const [date, setDate] = useState(() => {
    if (
      selected &&
      /^\d{4}-\d{2}-\d{2}$/.test(selected) &&
      Number.isFinite(Date.parse(selected)) &&
      new Date(selected).toISOString().slice(0, 10) === selected
    )
      return selected;
    return new Date().toISOString().slice(0, 10);
  });
  const t = useTranslations("calendar");

  return (
    <div className="schedule">
      <div className="board-switch" role="group" aria-label={t("title")}>
        {views.map((key) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {view === key && (
              <motion.span
                layoutId="calendar-tab"
                className="board-tab-bg"
                transition={
                  reduced
                    ? { duration: 0 }
                    : { type: "spring", stiffness: 440, damping: 37 }
                }
              />
            )}
            {t(key)}
          </button>
        ))}
      </div>
      {view === "month" ? (
        <StaffCalendar
          onDateChange={setDate}
          initialView="dayGridMonth"
          doctors={visible}
          lockedDoctorId={lockedId ?? undefined}
          initialDate={date}
        />
      ) : (
        <Board
          doctors={visible}
          view={view}
          date={date}
          setDate={setDate}
          lockedId={lockedId}
        />
      )}
    </div>
  );
}

function Board({
  doctors,
  view,
  date,
  setDate,
  lockedId,
}: {
  doctors: Doctor[];
  view: Exclude<View, "month">;
  date: string;
  setDate: (date: string) => void;
  lockedId?: string | null;
}) {
  const t = useTranslations("calendar");
  const common = useTranslations("common");
  const statusText = useTranslations("status");
  const locale = useLocale();
  const [doctor, setDoctor] = useState("");
  const [status, setStatus] = useState("");
  const [query, setQuery] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<{
    appointment: DetailAppointment;
    anchor: CardAnchor;
  } | null>(null);
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const days = view === "day" ? [date] : weekDays(date);
  const from = days[0];
  const last = days[days.length - 1];
  const { appointments, error } = useBoard(
    from,
    shiftDay(last, 1),
    lockedId || doctor,
    revision,
  );
  const columns = doctors.filter((d) => !doctor || d.id === doctor);
  const format = (key: string, short = false) =>
    new Date(key + "T00:00:00Z").toLocaleDateString(
      locale === "en" ? "en-GB" : "fr-FR",
      {
        weekday: short ? "short" : "long",
        day: "numeric",
        month: "short",
        timeZone: "UTC",
      },
    );
  const search = normalizeSearch(query);
  const matches = (appointments ?? []).filter((a) => {
    const info = toDetail(a, locale);
    return [info.patientName, info.serviceName, info.reference].some((value) =>
      normalizeSearch(value).includes(search),
    );
  });
  const filtered = matches.filter((a) => !status || a.status === status);
  const refresh = () => setRevision((n) => n + 1);

  function event(a: ApiAppointment, compact = false) {
    const info = toDetail(a, locale);
    const range = timeLabel(a.startsAt) + " – " + timeLabel(a.endsAt);
    const label = [
      info.patientName,
      range,
      info.serviceName,
      info.doctorName,
      statusText(STATUS_I18N[a.status]),
      a.checkedInAt ? t("checkedIn") : null,
    ].filter(Boolean).join(" · ");
    const pos = slotPosition(a);
    const timed = compact && view === "day";
    if (timed && pos.height <= 0) return null;
    return (
      <button
        key={a.id}
        title={label}
        aria-label={label}
        className={
          calClass(a.status) + " board-event" + (timed ? " timed" : "")
        }
        style={
          timed ? { top: pos.top + "%", height: pos.height + "%" } : undefined
        }
        onClick={(e: MouseEvent<HTMLButtonElement>) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setSelected({
            appointment: info,
            anchor: { x: rect.right, y: rect.top },
          });
        }}
      >
        <span>
          <strong>{info.patientName}</strong>
          <time>{timeLabel(a.startsAt)}</time>
        </span>
        {(!timed || pos.height >= 3) && <small>{info.serviceName}</small>}
        {!compact && (
          <>
            <small>
              {info.doctorName} · {range}
            </small>
            <StatusBadge status={a.status} />
            {a.checkedInAt && <small>{t("checkedIn")}</small>}
          </>
        )}
      </button>
    );
  }

  function dayEventStyle(a: ApiAppointment) {
    const start = new Date(a.startsAt);
    const end = new Date(a.endsAt);
    const startMinutes = start.getUTCHours() * 60 + start.getUTCMinutes();
    const endMinutes = end.getUTCHours() * 60 + end.getUTCMinutes();
    return {
      left: `${((startMinutes - 360) / 60) * 100}%`,
      width: `${Math.max(8, ((endMinutes - startMinutes) / 60) * 100)}%`,
    };
  }

  return (
    <>
      <div className="board-tools">
        <div className="board-date">
          <button onClick={() => setDate(today)}>{t("today")}</button>
          <button
            aria-label={t("previous")}
            onClick={() => setDate(shiftDay(date, -days.length))}
          >
            <ChevronLeft />
          </button>
          <label>
            <CalendarDays size={17} />
            {format(from)}
            {from !== last && " – " + format(last, true)}
            <input
              type="date"
              aria-label={t("pickDate")}
              value={date}
              onChange={(e) => {
                if (e.target.value) setDate(e.target.value);
              }}
            />
          </label>
          <button
            aria-label={t("next")}
            onClick={() => setDate(shiftDay(date, days.length))}
          >
            <ChevronRight />
          </button>
        </div>
        {!lockedId && (
          <select
            aria-label={t("filterDoctor")}
            value={doctor}
            onChange={(e) => setDoctor(e.target.value)}
          >
            <option value="">{t("allDoctors")}</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                Dr. {d.firstName} {d.lastName}
              </option>
            ))}
          </select>
        )}
        <label className="board-search">
          <Search size={17} />
          <input
            type="search"
            placeholder={t("search")}
            aria-label={t("search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      {error && (
        <p role="alert">
          {t("loadError")} <button onClick={refresh}>{t("retry")}</button>
        </p>
      )}
      {!appointments && !error && <p role="status">{common("loading")}</p>}
      {appointments && (
        <div className="board-layout">
          <aside className="board-queue">
            <div className="board-counts">
              {["", ...Object.keys(STATUS_I18N)].map((key) => {
                const count = key
                  ? matches.filter((a) => a.status === key).length
                  : matches.length;
                if (key && !count && status !== key) return null;
                return (
                  <button
                    key={key}
                    aria-pressed={key === status}
                    onClick={() => setStatus(key)}
                    className={key ? calClass(key) : ""}
                  >
                    {key ? statusText(STATUS_I18N[key]) : t("all")}{" "}
                    <b>{count}</b>
                  </button>
                );
              })}
            </div>
            <div className="board-list">
              {!filtered.length && (
                <p>
                  {matches.length || search
                    ? t("noMatch")
                    : t("noAppointments")}
                </p>
              )}
              {days.map((day) => {
                const items = filtered.filter((a) =>
                  a.startsAt.startsWith(day),
                );
                return (
                  items.length > 0 && (
                    <section key={day}>
                      {days.length > 1 && <h3>{format(day)}</h3>}
                      {items.map((a) => event(a))}
                    </section>
                  )
                );
              })}
            </div>
          </aside>
          {view !== "agenda" && (
            <div
              className="board-scroll"
              key={view}
              ref={(element) => {
                if (element && view === "day") element.scrollTop = 144;
              }}
            >
              <div
                className={view === "day" ? "day-board" : "week-board"}
                style={
                  { "--doctors": Math.max(1, columns.length) } as CSSProperties
                }
              >
                <div className="board-heading">
                  <span>{view === "day" ? "" : common("doctors")}</span>
                  {view === "day"
                    ? columns.map((d) => (
                        <div key={d.id}>
                          <b>
                            {d.firstName[0]}
                            {d.lastName[0]}
                          </b>
                          <strong title={d.firstName + " " + d.lastName}>
                            Dr. {d.firstName} {d.lastName}
                          </strong>
                          <small>
                            {
                              filtered.filter((a) => a.doctor.id === d.id)
                                .length
                            }
                          </small>
                        </div>
                      ))
                    : days.map((day) => (
                        <div
                          key={day}
                          className={day === today ? "current-day" : ""}
                        >
                          {format(day, true)}
                        </div>
                      ))}
                </div>
                {view === "day" ? (
                  <div className="day-grid">
                    <div className="day-grid-heading">
                      <strong>{common("doctors")}</strong>
                      {hours.map((h) => <time key={h}>{String(h).padStart(2, "0")}:00</time>)}
                    </div>
                    {columns.map((d) => (
                      <div key={d.id} className="day-grid-row">
                        <strong>Dr. {d.firstName} {d.lastName}</strong>
                        <div className="day-grid-track">
                          {hours.map((h) => <i key={h} />)}
                          {filtered.filter((a) => a.doctor.id === d.id).map((a) => (
                            <div key={a.id} className="day-grid-event" style={dayEventStyle(a)}>{event(a, true)}</div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  columns.map((d) => (
                    <div key={d.id} className="board-week-row">
                      <strong>
                        Dr. {d.firstName} {d.lastName}
                      </strong>
                      {days.map((day) => (
                        <div key={day}>
                          {filtered
                            .filter(
                              (a) =>
                                a.doctor.id === d.id &&
                                a.startsAt.startsWith(day),
                            )
                            .map((a) => event(a, true))}
                        </div>
                      ))}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
      <AppointmentDetailCard
        key={selected?.appointment.id}
        appointment={selected?.appointment ?? null}
        anchor={selected?.anchor ?? null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        onChanged={refresh}
      />
    </>
  );
}
