import { z } from 'zod';

const isoDateTime = z
  .string()
  .datetime({ offset: true })
  .transform((s) => new Date(s));

export const guestBookingSchema = z.object({
  doctorId: z.string().min(1),
  serviceId: z.string().min(1),
  startsAt: isoDateTime,
  guestFullName: z.string().trim().min(2).max(120),
  guestEmail: z.email(),
  guestPhone: z.string().trim().min(3).max(30),
  additionalInfoEnabled: z.boolean().optional(),
  address: z.string().max(300).optional(),
  emergencyContact: z.string().max(200).optional(),
  extraNotes: z.string().max(1000).optional(),
});
export type GuestBookingDto = z.infer<typeof guestBookingSchema>;

export const lookupSchema = z.object({
  reference: z.string().min(8).max(64),
  email: z.email(),
});
export type LookupDto = z.infer<typeof lookupSchema>;

export const patientBookingSchema = z.object({
  doctorId: z.string().min(1),
  serviceId: z.string().min(1),
  startsAt: isoDateTime,
  additionalInfoEnabled: z.boolean().optional(),
  address: z.string().max(300).optional(),
  emergencyContact: z.string().max(200).optional(),
  extraNotes: z.string().max(1000).optional(),
});
export type PatientBookingDto = z.infer<typeof patientBookingSchema>;

export const staffBookingSchema = z.object({
  doctorId: z.string().min(1),
  serviceId: z.string().min(1),
  startsAt: isoDateTime,
  patientId: z.string().min(1).optional(),
  guestFullName: z.string().trim().min(2).max(120).optional(),
  guestEmail: z.email().optional(),
  guestPhone: z.string().trim().min(3).max(30).optional(),
  extraNotes: z.string().max(1000).optional(),
});
export type StaffBookingDto = z.infer<typeof staffBookingSchema>;

export const statusChangeSchema = z.object({
  status: z.enum(['CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
  reason: z.string().max(500).optional(),
});
export type StatusChangeDto = z.infer<typeof statusChangeSchema>;

export const rescheduleSchema = z.object({
  startsAt: isoDateTime,
  doctorId: z.string().min(1).optional(),
  serviceId: z.string().min(1).optional(),
});
export type RescheduleDto = z.infer<typeof rescheduleSchema>;

export const patientCancelSchema = z.object({
  reason: z.string().max(500).optional(),
});
export type PatientCancelDto = z.infer<typeof patientCancelSchema>;