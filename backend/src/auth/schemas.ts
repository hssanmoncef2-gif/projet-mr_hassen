import { z } from 'zod';

export const passwordSchema = z.string().min(10).max(128);

export const patientRegisterSchema = z.object({
  email: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9_]{0,31}@carevia\.com$/),
  password: passwordSchema,
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(3).max(30).optional(),
  dateOfBirth: z.iso.date().optional(), // "YYYY-MM-DD"
});
export type PatientRegisterDto = z.infer<typeof patientRegisterSchema>;

export const loginSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email(),
});
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;

export const updateProfileSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().min(3).max(30).nullable().optional(),
  language: z.enum(['fr', 'en']).optional(),
  additionalInfoEnabled: z.boolean().optional(),
  address: z.string().max(300).nullable().optional(),
  emergencyContact: z.string().max(200).nullable().optional(),
});
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
