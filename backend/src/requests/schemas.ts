import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const bookingRequestBaseSchema = z.object({
  serviceId: z.string().min(1),
  doctorId: z.string().min(1).optional(),
  preferredDates: z.array(z.iso.date()).min(1).max(10),
  preferredTimes: z.array(z.string().regex(timeRegex)).max(10).optional(),
  message: z.string().max(1000).optional(),
});

export const guestRequestSchema = bookingRequestBaseSchema.extend({
  guestFullName: z.string().trim().min(2).max(120),
  guestEmail: z.email(),
  guestPhone: z.string().trim().min(3).max(30).optional(),
});
export type GuestRequestDto = z.infer<typeof guestRequestSchema>;

export const patientRequestSchema = bookingRequestBaseSchema;
export type PatientRequestDto = z.infer<typeof patientRequestSchema>;

export const rescheduleRequestSchema = z.object({
  appointmentId: z.string().min(1),
  preferredDates: z.array(z.iso.date()).min(1).max(3),
  preferredTimes: z.array(z.string().regex(timeRegex)).max(3).optional(),
  message: z.string().trim().max(1000).optional(),
});
export type RescheduleRequestDto = z.infer<typeof rescheduleRequestSchema>;

export const offerRescheduleSchema = z.object({
  startsAt: z.string().datetime({ offset: true }).transform((value) => new Date(value)),
  staffNote: z.string().trim().max(1000).optional(),
});
export type OfferRescheduleDto = z.infer<typeof offerRescheduleSchema>;

export const counterRescheduleSchema = z.object({
  preferredDates: z.array(z.iso.date()).min(1).max(3),
  preferredTimes: z.array(z.string().regex(timeRegex)).max(3).optional(),
  message: z.string().trim().max(1000).optional(),
});
export type CounterRescheduleDto = z.infer<typeof counterRescheduleSchema>;

export const requestUpdateSchema = z.object({
  status: z.enum(['OFFERED', 'FULFILLED', 'CLOSED']).optional(),
  staffNote: z.string().max(1000).optional(),
});
export type RequestUpdateDto = z.infer<typeof requestUpdateSchema>;

export const requestLookupSchema = z.object({ email: z.email() });
export type RequestLookupDto = z.infer<typeof requestLookupSchema>;
