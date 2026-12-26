import type { DetailAppointment } from "./appointment-detail-card";

export interface ApiAppointment {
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

export function toDetail(a: ApiAppointment, locale: string): DetailAppointment {
  const doctorName = `Dr. ${a.doctor.firstName} ${a.doctor.lastName}`;
  const serviceName = locale === "fr" ? a.service.nameFr : a.service.nameEn;
  const patientName = a.patient
    ? `${a.patient.firstName} ${a.patient.lastName}`
    : (a.guestFullName ?? "—");

  return {
    id: a.id,
    reference: a.reference,
    status: a.status,
    startsAt: a.startsAt,
    endsAt: a.endsAt,
    doctorName,
    serviceName,
    patientName,
    guestEmail: a.guestEmail,
  };
}

export function shiftDay(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekDays(date: string): string[] {
  const d = new Date(date + "T00:00:00Z");
  const day = d.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setUTCDate(monday.getUTCDate() + mondayOffset);

  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(monday);
    current.setUTCDate(monday.getUTCDate() + i);
    result.push(current.toISOString().slice(0, 10));
  }
  return result;
}

export function timeLabel(iso: string | Date): string {
  const d = new Date(iso);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function slotPosition(a: ApiAppointment): {
  top: number;
  height: number;
} {
  const gridStart = 6 * 60;
  const gridEnd = 22 * 60;
  const gridDuration = gridEnd - gridStart;

  const start = new Date(a.startsAt);
  const end = new Date(a.endsAt);

  const startMinutes = start.getUTCHours() * 60 + start.getUTCMinutes();
  const endMinutes = startMinutes + (end.getTime() - start.getTime()) / 60000;

  const clampedStart = Math.max(startMinutes, gridStart);
  const clampedEnd = Math.min(endMinutes, gridEnd);

  const top = ((clampedStart - gridStart) / gridDuration) * 100;
  const height = ((clampedEnd - clampedStart) / gridDuration) * 100;

  return { top, height };
}
