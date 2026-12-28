import type { Doctor, Service } from "@/lib/content";

export function initialBooking(
  services: Service[],
  doctors: Doctor[],
  serviceId: string | null,
  doctorId: string | null,
) {
  const requestedService = services.find((s) => s.id === serviceId);
  const requestedDoctor = doctors.find((d) => d.id === doctorId);
  const service = requestedService && requestedDoctor && !doctorMatchesService(requestedDoctor, requestedService)
    ? services.find((item) => doctorMatchesService(requestedDoctor, item)) ?? requestedService
    : requestedService;
  const validService = service?.id ?? null;
  const validDoctor = requestedDoctor && service && doctorMatchesService(requestedDoctor, service)
    ? requestedDoctor.id : null;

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
