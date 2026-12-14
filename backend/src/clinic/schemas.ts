import { z } from 'zod';

export const settingsUpdateSchema = z.object({
  clinicName: z.string().min(1).max(120).optional(),
  taglineFr: z.string().max(200).nullable().optional(),
  taglineEn: z.string().max(200).nullable().optional(),
  introFr: z.string().max(4000).nullable().optional(),
  introEn: z.string().max(4000).nullable().optional(),
  address: z.string().max(300).nullable().optional(),
  city: z.string().max(120).nullable().optional(),
  phone: z.string().max(30).nullable().optional(),
  email: z.email().nullable().optional(),
  website: z.string().max(200).nullable().optional(),
  logoUrl: z.string().max(500).nullable().optional(),

  cooldownMinutes: z.number().int().min(0).max(120).optional(),
  cancellationDeadlineHours: z.number().int().min(0).max(336).optional(),
  rescheduleDeadlineHours: z.number().int().min(0).max(336).optional(),
  waitlistClaimExpiryMinutes: z.number().int().min(5).max(1440).optional(),
  allowGuestBooking: z.boolean().optional(),
  maxAdvanceBookingDays: z.number().int().min(1).max(365).optional(),

  notifyOnConfirm: z.boolean().optional(),
  notifyOnChange: z.boolean().optional(),
  notifyOnCancel: z.boolean().optional(),
  notifyReminders: z.boolean().optional(),
  reminderLeadHours: z.number().int().min(1).max(168).optional(),
});
export type SettingsUpdateDto = z.infer<typeof settingsUpdateSchema>;

export const openingHoursUpdateSchema = z.object({
  hours: z
    .array(
      z.object({
        dayOfWeek: z.number().int().min(0).max(6),
        isOpen: z.boolean(),
        openMinute: z.number().int().min(0).max(1439).nullable().optional(),
        closeMinute: z.number().int().min(1).max(1440).nullable().optional(),
      }),
    )
    .length(7),
});
export type OpeningHoursUpdateDto = z.infer<typeof openingHoursUpdateSchema>;

export const landingContentUpdateSchema = z.object({
  taglineFr: z.string().max(200).nullable().optional(),
  taglineEn: z.string().max(200).nullable().optional(),
  introFr: z.string().max(4000).nullable().optional(),
  introEn: z.string().max(4000).nullable().optional(),
});
export type LandingContentUpdateDto = z.infer<typeof landingContentUpdateSchema>;

export const testimonialSchema = z.object({
  authorName: z.string().trim().min(1).max(120),
  authorLocation: z.string().max(120).optional(),
  quoteFr: z.string().min(1).max(1000),
  quoteEn: z.string().min(1).max(1000),
  rating: z.number().int().min(1).max(5).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
});
export type TestimonialDto = z.infer<typeof testimonialSchema>;

export const faqSchema = z.object({
  questionFr: z.string().min(1).max(300),
  questionEn: z.string().min(1).max(300),
  answerFr: z.string().min(1).max(2000),
  answerEn: z.string().min(1).max(2000),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(100).optional(),
});
export type FaqDto = z.infer<typeof faqSchema>;