import { addMinutes } from "../src/appointments/time.utils.js";

import type { Prisma } from "../src/generated/prisma/client.js";

export function clinicWeek(now: Date) {
  const results: Prisma.AppointmentUncheckedCreateInput[] = [];
  const doctorId = "doc_medalitrad";
  const patients = ["user_patient1", "user_patient2", "user_patient3", "user_patient4"];

  const services = [
    { serviceId: "svc_general_consult", duration: 30, status: "CONFIRMED" },
    { serviceId: "svc_follow_up", duration: 15, status: "CONFIRMED" },
    { serviceId: "svc_dental_checkup", duration: 30, status: "PENDING" },
  ] as const;

  // Find next Monday strictly after now (UTC)
  const nowUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayOfWeek = nowUtc.getUTCDay(); // 0=Sun, 1=Mon, ...
  let daysUntilMonday = (8 - dayOfWeek) % 7;
  if (daysUntilMonday === 0) daysUntilMonday = 7;
  const nextMonday = new Date(nowUtc);
  nextMonday.setUTCDate(nowUtc.getUTCDate() + daysUntilMonday);

  // Find most recent weekday strictly before today (UTC)
  let pastDay = new Date(nowUtc);
  do {
    pastDay.setUTCDate(pastDay.getUTCDate() - 1);
  } while (pastDay.getUTCDay() === 0 || pastDay.getUTCDay() === 6);

  // Weekday hours: Mon-Fri
  const weekdayHours = [
    [8, 9, 10, 11],
    [14, 15, 16, 8],
    [9, 10, 11, 14],
    [10, 11, 14, 15],
    [11, 14, 15, 16],
  ];

  // Saturday hours
  const saturdayHours = [9, 10];

  // Build future week appointments
  let refCounter = 1;
  let patientIdx = 0;

  for (let day = 0; day < 5; day++) {
    const date = new Date(nextMonday);
    date.setUTCDate(nextMonday.getUTCDate() + day);

    const hours = weekdayHours[day];
    for (let slot = 0; slot < 4; slot++) {
      const svc = services[(day * 4 + slot) % 3];
      const patient = patients[(patientIdx + day) % 4];
      patientIdx++;

      const startsAt = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hours[slot], 0, 0));
      const endsAt = addMinutes(startsAt, svc.duration);

      const isCancelled = day === 2 && slot === 3;

      results.push({
        reference: `clinic-future-${refCounter++}`,
        doctorId,
        serviceId: svc.serviceId,
        patientId: patient,
        startsAt,
        endsAt,
        status: isCancelled ? "CANCELLED" : svc.status,
        checkedInAt: null,
        cancellationReason: isCancelled ? "Annulation demandée par le patient" : null,
      });
    }
  }

  // Saturday: 2 appointments
  {
    const date = new Date(nextMonday);
    date.setUTCDate(nextMonday.getUTCDate() + 5);

    for (let slot = 0; slot < 2; slot++) {
      const svc = services[(slot + 1) % 3];
      const patient = patients[patientIdx % 4];
      patientIdx++;

      const startsAt = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), saturdayHours[slot], 0, 0));
      const endsAt = addMinutes(startsAt, svc.duration);

      results.push({
        reference: `clinic-future-${refCounter++}`,
        doctorId,
        serviceId: svc.serviceId,
        patientId: patient,
        startsAt,
        endsAt,
        status: svc.status,
        checkedInAt: null,
        cancellationReason: null,
      });
    }
  }

  // Past appointments on most recent weekday strictly before today
  const pastHours = [8, 9, 10, 11];
  const pastStatuses: Array<"COMPLETED" | "NO_SHOW" | "CANCELLED"> = ["COMPLETED", "COMPLETED", "NO_SHOW", "CANCELLED"];

  for (let i = 0; i < 4; i++) {
    const svc = services[i % 2];
    const patient = patients[i % 4];
    const startsAt = new Date(Date.UTC(pastDay.getUTCFullYear(), pastDay.getUTCMonth(), pastDay.getUTCDate(), pastHours[i], 0, 0));
    const endsAt = addMinutes(startsAt, svc.duration);
    const status = pastStatuses[i];

    const checkedInAt = (i < 2) ? addMinutes(startsAt, -5) : null;

    results.push({
      reference: `clinic-past-${refCounter++}`,
      doctorId,
      serviceId: svc.serviceId,
      patientId: patient,
      startsAt,
      endsAt,
      status,
      checkedInAt,
      cancellationReason: status === "CANCELLED" ? "Médecin indisponible" : null,
    });
  }

  // Keep a full working week of completed visits visible in the staff agenda.
  // Each weekday has arrivals recorded so the check-in flow feels operational.
  for (let offset = 1; offset <= 4; offset++) {
    const date = new Date(pastDay);
    date.setUTCDate(pastDay.getUTCDate() - offset);
    if (date.getUTCDay() === 0 || date.getUTCDay() === 6) continue;
    for (let slot = 0; slot < 2; slot++) {
      const startsAt = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 9 + slot * 2, 0, 0));
      const endsAt = addMinutes(startsAt, 30);
      results.push({
        reference: `week-past-${offset}-${slot + 1}`,
        doctorId,
        serviceId: slot === 0 ? "svc_general_consult" : "svc_follow_up",
        patientId: patients[(offset + slot) % patients.length],
        startsAt,
        endsAt,
        status: "COMPLETED",
        checkedInAt: addMinutes(startsAt, -8),
        cancellationReason: null,
      });
    }
  }

  return results;
}
