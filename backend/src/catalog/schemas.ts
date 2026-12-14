import { z } from 'zod';

const slugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'slug must be lowercase-hyphenated')
  .max(80);

export const specialtyCreateSchema = z.object({
  slug: slugSchema,
  nameFr: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  descriptionFr: z.string().max(2000).optional(),
  descriptionEn: z.string().max(2000).optional(),
  icon: z.string().max(200).optional(),
  imageUrl: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});
export type SpecialtyCreateDto = z.infer<typeof specialtyCreateSchema>;
export const specialtyUpdateSchema = specialtyCreateSchema.partial();
export type SpecialtyUpdateDto = z.infer<typeof specialtyUpdateSchema>;

export const serviceCreateSchema = z.object({
  specialtyId: z.string().min(1),
  slug: slugSchema,
  nameFr: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  descriptionFr: z.string().max(2000).optional(),
  descriptionEn: z.string().max(2000).optional(),
  defaultDurationMin: z.number().int().min(5).max(480).optional(),
  autoConfirm: z.boolean().optional(),
  imageUrl: z.string().max(500).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});
export type ServiceCreateDto = z.infer<typeof serviceCreateSchema>;
export const serviceUpdateSchema = serviceCreateSchema.partial();
export type ServiceUpdateDto = z.infer<typeof serviceUpdateSchema>;

export const doctorCreateSchema = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.email().optional(),
  phone: z.string().trim().min(3).max(30).optional(),
  photoUrl: z.string().max(500).optional(),
  bioFr: z.string().max(4000).optional(),
  bioEn: z.string().max(4000).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
  specialtyIds: z.array(z.string().min(1)).max(20).optional(),
});
export type DoctorCreateDto = z.infer<typeof doctorCreateSchema>;
export const doctorUpdateSchema = doctorCreateSchema.partial();
export type DoctorUpdateDto = z.infer<typeof doctorUpdateSchema>;