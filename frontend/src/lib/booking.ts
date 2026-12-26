import type { Doctor, Service } from "@/lib/content";

export function initialBooking(
  services: Service[],
  doctors: Doctor[],
  serviceId: string | null,
  doctorId: string | null,
) {
  const validService =
    serviceId && services.some((s) => s.id === serviceId) ? serviceId : null;
  const validDoctor =
    doctorId && doctors.some((d) => d.id === doctorId) ? doctorId : null;

  if (validService && validDoctor)
    return {
      serviceId: validService,
      doctorId: validDoctor,
      step: "date" as const,
    };
  if (!validService)
    return { serviceId: null, doctorId: validDoctor, step: "service" as const };
  return { serviceId: validService, doctorId: null, step: "doctor" as const };
}

export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
