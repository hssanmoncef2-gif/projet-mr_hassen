"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";
import {
  AppointmentDetailDialog,
  type DetailAppointment,
} from "@/components/staff/appointment-detail-dialog";
import type { Doctor } from "@/lib/content";

/**
 * Per-doctor day view (spec §16 "separate doctor columns"): a lightweight
 * CSS grid — time rows × doctor columns — built on the free API only (no
 * premium FullCalendar plugins). Click a block for details/actions.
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

const STATUS_COLOR: Record<string, string> = {
  PENDING: "var(--status-pending)",
  CONFIRMED: "var(--status-confirmed)",
  COMPLETED: "var(--status-completed)",
  CANCELLED: "var(--status-cancelled)",
  REJECTED: "var(--status-rejected)",
  NO_SHOW: "var(--status-noshow)",
};

const ROW_MINUTES = 30;
const DAY_START = 6 * 60; // 06:00
const DAY_END = 22 * 60; // 22:00

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function minutesOf(iso: string): number {
  const d = new Date(iso);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

function fmtTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(
    d.getUTCMinutes(),
  ).padStart(2, "0")}`;
}

export function DoctorDayGrid({ doctors }: { doctors: Doctor[] }) {
  const t = useTranslations("calendar");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [date, setDate] = useState(todayKey);
  const [appts, setAppts] = useState<ApiAppointment[] | null>(null);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<DetailAppointment | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [reloadN, setReloadN] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // backend `to` filter is exclusive (< toT00:00Z) → next day
    const to = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86_400_000)
      .toISOString()
      .slice(0, 10);
    const params = new URLSearchParams({ from: date, to, pageSize: "500" });
    apiFetch<{ items: ApiAppointment[] }>(`/api/appointments?${params}`, {
      headers: authHeaders(),
    })
      .then((res) => {
        if (!cancelled) setAppts(res.items);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [date, reloadN]);

  const openDetail = useCallback((a: ApiAppointment) => {
    setSelected({
      id: a.id,
      reference: a.reference,
      status: a.status,
      startsAt: a.startsAt,
      endsAt: a.endsAt,
      doctorName: `Dr. ${a.doctor.firstName} ${a.doctor.lastName}`,
      serviceName: locale === "en" ? a.service.nameEn : a.service.nameFr,
      patientName: a.patient
        ? `${a.patient.firstName} ${a.patient.lastName}`
        : (a.guestFullName ?? "—"),
      guestEmail: a.guestEmail,
    });
    setDialogOpen(true);
  }, [locale]);

  const rows: number[] = [];
  for (let m = DAY_START; m < DAY_END; m += ROW_MINUTES) rows.push(m);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-48 space-y-1.5">
          <Label htmlFor="daygrid-date">{t("pickDate")}</Label>
          <Input
            id="daygrid-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-[var(--destructive)]">
          {t("loadError")}
        </p>
      )}
      {!appts && !error && (
        <p className="text-sm text-[var(--muted-foreground)]">{tCommon("loading")}</p>
      )}

      {appts && (
        <div className="surface-card overflow-x-auto rounded-2xl p-3">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-16 border-b border-[var(--border)] p-2 text-left text-xs font-medium text-[var(--muted-foreground)]">
                  &nbsp;
                </th>
                {doctors.map((d) => (
                  <th
                    key={d.id}
                    className="border-b border-l border-[var(--border)] p-2 text-left text-xs font-semibold"
                  >
                    Dr. {d.firstName} {d.lastName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m}>
                  <td className="border-b border-[var(--border)] p-1 align-top text-xs text-[var(--muted-foreground)]">
                    {String(Math.floor(m / 60)).padStart(2, "0")}:
                    {String(m % 60).padStart(2, "0")}
                  </td>
                  {doctors.map((d) => {
                    const cell = appts.filter(
                      (a) =>
                        a.doctor.id === d.id &&
                        Math.floor(minutesOf(a.startsAt) / ROW_MINUTES) *
                          ROW_MINUTES ===
                          m,
                    );
                    return (
                      <td
                        key={d.id}
                        className="border-b border-l border-[var(--border)] p-1 align-top"
                      >
                        {cell.map((a) => (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => openDetail(a)}
                            className="mb-1 block w-full rounded-xl border-l-4 px-2 py-1 text-left text-xs font-medium"
                            style={{
                              borderColor:
                                STATUS_COLOR[a.status] ?? "var(--muted-foreground)",
                              backgroundColor: "var(--muted)",
                            }}
                          >
                            <span className="block">
                              {fmtTime(a.startsAt)} ·{" "}
                              {a.patient
                                ? `${a.patient.firstName} ${a.patient.lastName}`
                                : (a.guestFullName ?? "—")}
                            </span>
                            <span className="block text-[10px] text-[var(--muted-foreground)]">
                              {locale === "en" ? a.service.nameEn : a.service.nameFr}
                            </span>
                          </button>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AppointmentDetailDialog
        appointment={selected}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onChanged={() => setReloadN((n) => n + 1)}
      />
    </div>
  );
}