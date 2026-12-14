import { z } from 'zod';

export const patientCreateSchema = z.object({
  email: z.email(),
  password: z.string().min(10).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(3).max(30).optional(),
  dateOfBirth: z.iso.date().optional(),
});
export type PatientCreateDto = z.infer<typeof patientCreateSchema>;

export const patientUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().min(3).max(30).nullable().optional(),
  dateOfBirth: z.iso.date().nullable().optional(),
  language: z.enum(['fr', 'en']).optional(),
  isActive: z.boolean().optional(),
  additionalInfoEnabled: z.boolean().optional(),
  address: z.string().max(300).nullable().optional(),
  emergencyContact: z.string().max(200).nullable().optional(),
});
export type PatientUpdateDto = z.infer<typeof patientUpdateSchema>;

export const staffCreateSchema = z.object({
  email: z.email(),
  password: z.string().min(10).max(128),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(3).max(30).optional(),
  roleId: z.string().min(1),
  doctorId: z.string().min(1).optional(), // link an existing doctor to this login
});
export type StaffCreateDto = z.infer<typeof staffCreateSchema>;

export const staffUpdateSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  phone: z.string().trim().min(3).max(30).nullable().optional(),
  roleId: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
  resetPassword: z.string().min(10).max(128).optional(),
  doctorId: z.string().min(1).nullable().optional(), // link / unlink doctor login
});
export type StaffUpdateDto = z.infer<typeof staffUpdateSchema>;

export const roleCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().max(300).optional(),
  permissions: z
    .array(
      z.enum([
        'APPOINTMENTS_MANAGE',
        'PATIENTS_MANAGE',
        'DOCTORS_MANAGE',
        'SCHEDULES_MANAGE',
        'SERVICES_MANAGE',
        'SETTINGS_MANAGE',
        'STAFF_MANAGE',
        'ROLES_MANAGE',
        'LANDING_MANAGE',
        'ANALYTICS_VIEW',
        'REQUESTS_MANAGE',
        'WAITLIST_MANAGE',
        'AUDIT_VIEW',
      ]),
    )
    .max(20)
    .optional(),
});
export type RoleCreateDto = z.infer<typeof roleCreateSchema>;
export const roleUpdateSchema = roleCreateSchema.partial();
export type RoleUpdateDto = z.infer<typeof roleUpdateSchema>;