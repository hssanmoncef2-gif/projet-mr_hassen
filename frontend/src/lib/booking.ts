import type { Doctor, Service } from "@/lib/content";

export function initialBooking(
  services: Service[],
  doctors: Doctor[],
  serviceId: string | null,
  doctorId: string | null,
) {
  const service = services.find((s) => s.id === serviceId);
  const validService = service?.id ?? null;
  const validDoctor =
    doctorId && service && doctors.some((d) => d.id === doctorId && doctorMatchesService(d, service)) ? doctorId : null;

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

export function doctorMatchesService(doctor: Doctor, service: Service): boolean {
  return doctor.specialties.some((specialty) => specialty.id === service.specialty.id);
}

export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
