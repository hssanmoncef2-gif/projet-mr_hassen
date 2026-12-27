"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Inbox,
  Hourglass,
  Users,
  BarChart3,
  Settings,
  CalendarCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth-client";
import { StatusBadge } from "@/components/status-badge";
import { useBoard } from "./use-board";
import {
  dayLabel,
  shiftDay,
  summarizeWeek,
  timeLabel,
  toDetail,
  weekDays,
} from "./calendar-data";

const shortcuts = [
  ["approvals", "APPOINTMENTS_MANAGE", ClipboardCheck],
  ["requests", "REQUESTS_MANAGE", Inbox],
  ["waitlist", "WAITLIST_MANAGE", Hourglass],
  ["patients", "PATIENTS_MANAGE", Users],
  ["analytics", "ANALYTICS_VIEW", BarChart3],
  ["admin", "SETTINGS_MANAGE", Settings],
] as const;

export function StaffHome() {
  const t = useTranslations("staff");
  const locale = useLocale();
  const { user, hasPermission } = useAuth();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  if (!user?.staff) return null;
  const canManage = hasPermission("APPOINTMENTS_MANAGE");
  const agenda = user.staff.doctorId ? "/doctor" : "/staff/calendar";

  return (
    <div className="staff-overview">
      <section className="workspace-banner">
        <div className="banner-date">
          <CalendarDays size={17} />
          {dayLabel(today, locale)}
        </div>
        <h1>{t("welcome", { name: user.firstName })}</h1>
        {canManage && (
          <Link href={agenda}>
            {t("calendar")} <ArrowUpRight size={18} />
          </Link>
        )}
      </section>
      {canManage && (
        <WeekOverview
          today={today}
          doctorId={user.staff.doctorId ?? ""}
          agenda={agenda}
        />
      )}
      <nav className="workspace-shortcuts" aria-label={t("overview")}>
        {shortcuts
          .filter(([, permission]) => hasPermission(permission))
          .map(([key, , Icon]) => (
            <Link href={key === "admin" ? "/admin" : "/staff/" + key} key={key}>
              <Icon size={22} />
              <span>{t(key)}</span>
              <ArrowUpRight size={16} />
            </Link>
          ))}
      </nav>
    </div>
  );
}

function WeekOverview({
  today,
  doctorId,
  agenda,
}: {
  today: string;
  doctorId: string;
  agenda: string;
}) {
  const t = useTranslations("calendar");
  const common = useTranslations("common");
  const status = useTranslations("status");
  const locale = useLocale();
  const reduced = useReducedMotion();
  const [date, setDate] = useState(today);
  const [revision, setRevision] = useState(0);
  const days = weekDays(date);
  const { appointments, error } = useBoard(
    days[0],
    shiftDay(days[6], 1),
    doctorId,
    revision,
  );
  const { counts, selected, total, confirmed, pending, completed } =
    summarizeWeek(appointments ?? [], days, date);
  const max = Math.max(1, ...counts);
  const moveWeek = (delta: number) => setDate(shiftDay(date, delta * 7));
  const weekday = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    timeZone: "UTC",
  });

  return (
    <div className="week-overview">
      <section className="week-chart">
        <div className="panel-heading">
          <div>
            <h2>{t("appointments")}</h2>
            <p>
              {dayLabel(days[0], locale, true)} –{" "}
              {dayLabel(days[6], locale, true)}
            </p>
          </div>
          <div className="week-controls">
            <button aria-label={t("previous")} onClick={() => moveWeek(-1)}>
              <ChevronLeft />
            </button>
            <button onClick={() => setDate(today)}>{t("today")}</button>
            <button aria-label={t("next")} onClick={() => moveWeek(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
        {error ? (
          <button onClick={() => setRevision((n) => n + 1)}>
            {t("loadError")} · {t("retry")}
          </button>
        ) : !appointments ? (
          <p role="status">{common("loading")}</p>
        ) : (
          <>
            <div className="week-total">
              <strong>{total}</strong> {t("weekTotal")}
            </div>
            <div className="week-columns">
              {days.map((day, i) => (
                <button
                  key={day}
                  aria-pressed={date === day}
                  onClick={() => setDate(day)}
                  aria-label={
                    dayLabel(day, locale) +
                    " · " +
                    counts[i] +
                    " " +
                    t("appointments")
                  }
                >
                  <span className="bar-track">
                    <motion.span
                      className="week-bar"
                      initial={reduced ? false : { scaleY: 0 }}
                      animate={{ scaleY: 1 }}
                      transition={{
                        delay: reduced ? 0 : i * 0.05,
                        duration: reduced ? 0 : 0.65,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      style={{ height: (counts[i] / max) * 83 + "%" }}
                    />
                    <b>{counts[i]}</b>
                  </span>
                  <span>{weekday.format(new Date(day))}</span>
                  <strong>{day.slice(-2)}</strong>
                </button>
              ))}
            </div>
            <div className="week-status">
              <span>
                {status("confirmed")} <b>{confirmed}</b>
              </span>
              <span>
                {status("pending")} <b>{pending}</b>
              </span>
              <span>
                {status("completed")} <b>{completed}</b>
              </span>
            </div>
          </>
        )}
      </section>
      <section className="day-preview">
        <div className="panel-heading">
          <div>
            <h2>{date === today ? t("today") : dayLabel(date, locale)}</h2>
            <p>
              {selected.length} · {t("appointments")}
            </p>
          </div>
          <Link
            href={agenda + "?date=" + date}
            aria-label={t("openDay")}
            title={t("openDay")}
          >
            <ArrowUpRight />
          </Link>
        </div>
        {appointments && (
          <div className="preview-list" key={date}>
            {!selected.length && (
              <div className="day-empty">
                <CalendarCheck size={38} />
                <p>{t("noAppointments")}</p>
              </div>
            )}
            {selected.map((a) => {
              const info = toDetail(a, locale);
              return (
                <div key={a.id} className="preview-row">
                  <time>{timeLabel(a.startsAt)}</time>
                  <div>
                    <b>{info.patientName}</b>
                    <small>
                      {info.serviceName} · {info.doctorName}
                    </small>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
