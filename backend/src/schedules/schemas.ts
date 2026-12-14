import { z } from 'zod';

const minuteSchema = z.number().int().min(0).max(1439);

export const weeklyDaySchema = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6), // 0=Sun .. 6=Sat
    startMinute: minuteSchema,
    endMinute: z.number().int().min(1).max(1440),
    breakStartMinute: minuteSchema.nullable().optional(),
    breakEndMinute: minuteSchema.nullable().optional(),
  })
  .refine((d) => d.endMinute > d.startMinute, {
    message: 'endMinute must be after startMinute',
  })
  .refine(
    (d) =>
      (d.breakStartMinute == null) === (d.breakEndMinute == null) ||
      d.breakStartMinute == null ||
      d.breakEndMinute == null ||
      d.breakEndMinute > d.breakStartMinute,
    { message: 'Invalid break window' },
  );

export const weeklyScheduleUpdateSchema = z.object({
  days: z.array(weeklyDaySchema).max(7),
});
export type WeeklyScheduleUpdateDto = z.infer<typeof weeklyScheduleUpdateSchema>;

const exceptionBaseSchema = z.object({
  doctorId: z.string().min(1).nullable().optional(), // null => clinic-wide
  type: z.enum(['HOLIDAY', 'UNAVAILABLE', 'BLOCK', 'TEMP_CHANGE']),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  startMinute: minuteSchema.nullable().optional(),
  endMinute: z.number().int().min(1).max(1440).nullable().optional(),
  note: z.string().max(500).optional(),
});

export const exceptionCreateSchema = exceptionBaseSchema
  .refine((e) => e.endDate >= e.startDate, {
    message: 'endDate must not be before startDate',
  })
  .refine(
    (e) =>
      e.type === 'BLOCK' || e.type === 'TEMP_CHANGE'
        ? e.startMinute != null && e.endMinute != null && e.endMinute > e.startMinute
        : true,
    { message: 'BLOCK and TEMP_CHANGE require a valid minute window' },
  );
export type ExceptionCreateDto = z.infer<typeof exceptionCreateSchema>;
export const exceptionUpdateSchema = exceptionBaseSchema.partial();
export type ExceptionUpdateDto = z.infer<typeof exceptionUpdateSchema>;

export const replacementCreateSchema = z
  .object({
    date: z.iso.date(),
    replacedDoctorId: z.string().min(1),
    replacementDoctorId: z.string().min(1),
    startMinute: minuteSchema.nullable().optional(),
    endMinute: z.number().int().min(1).max(1440).nullable().optional(),
    note: z.string().max(500).optional(),
  })
  .refine((r) => r.replacedDoctorId !== r.replacementDoctorId, {
    message: 'A doctor cannot replace themselves',
  });
export type ReplacementCreateDto = z.infer<typeof replacementCreateSchema>;