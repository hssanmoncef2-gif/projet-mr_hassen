import { z } from 'zod';

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

export const waitlistBaseSchema = z.object({
  serviceId: z.string().min(1).optional(),
  doctorId: z.string().min(1).optional(),
  preferredDates: z.array(z.iso.date()).max(10).optional(),
  preferredTimes: z.array(z.string().regex(timeRegex)).max(10).optional(),
});

export const guestWaitlistSchema = waitlistBaseSchema.extend({
  guestFullName: z.string().trim().min(2).max(120),
  guestEmail: z.email(),
  guestPhone: z.string().trim().min(3).max(30).optional(),
});
export type GuestWaitlistDto = z.infer<typeof guestWaitlistSchema>;

export const patientWaitlistSchema = waitlistBaseSchema;
export type PatientWaitlistDto = z.infer<typeof patientWaitlistSchema>;

export const claimSchema = z.object({
  claimToken: z.string().min(20).max(200),
});
export type ClaimDto = z.infer<typeof claimSchema>;