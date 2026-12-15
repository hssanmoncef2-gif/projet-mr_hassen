import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  computeDaySlots,
  dateAtMinutes,
  dateKey,
  dayOfWeekUtc,
  parseDateKey,
  startOfDayUtc,
  type MinuteWindow,
} from './time.utils.js';

export interface AvailabilitySlot {
  startsAt: string;
  endsAt: string;
  available: boolean;
  reason?: 'break' | 'booked' | 'cooldown';
}

export type ClosedReason =
  | 'doctor-not-found'
  | 'service-not-found'
  | 'past-date'
  | 'too-far-ahead'
  | 'clinic-closed'
  | 'no-schedule'
  | 'holiday'
  | 'unavailable';

export interface DayAvailability {
  doctorId: string;
  /** Doctor the appointment would actually be with (replacement shifts). */
  actingDoctorId: string;
  serviceId: string;
  date: string;
  durationMin: number;
  status: 'open' | 'closed';
  closedReason?: ClosedReason;
  coveredBy?: { id: string; firstName: string; lastName: string };
  slots: AvailabilitySlot[];
}

const ACTIVE_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'] as const;

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Duration (minutes) for a doctor+service pair. */
  async getDurationMin(doctorId: string, serviceId: string): Promise<number> {
    const [override, service] = await this.prisma.$transaction([
      this.prisma.doctorServiceDuration.findUnique({
        where: { doctorId_serviceId: { doctorId, serviceId } },
      }),
      this.prisma.service.findUnique({
        where: { id: serviceId },
        select: { defaultDurationMin: true, isActive: true },
      }),
    ]);
    if (!service || !service.isActive) {
      throw new Error(`Service not found or inactive: ${serviceId}`);
    }
    return override?.durationMin ?? service.defaultDurationMin;
  }

  async getDaySlots(
    doctorId: string,
    serviceId: string,
    date: string,
  ): Promise<DayAvailability> {
    const dayDate = parseDateKey(date);
    const base: DayAvailability = {
      doctorId,
      actingDoctorId: doctorId,
      serviceId,
      date,
      durationMin: 0,
      status: 'closed',
      slots: [],
    };

    // ------------------------------------------------------------ validations
    const doctor = await this.prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { id: true, isActive: true, firstName: true, lastName: true },
    });
    if (!doctor || !doctor.isActive) return { ...base, closedReason: 'doctor-not-found' };

    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true, isActive: true, defaultDurationMin: true },
    });
    if (!service || !service.isActive)
      return { ...base, closedReason: 'service-not-found' };

    const today = startOfDayUtc(new Date());
    if (dayDate.getTime() < today.getTime())
      return { ...base, closedReason: 'past-date' };

    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
      select: { cooldownMinutes: true, maxAdvanceBookingDays: true },
    });
    const cooldownMin = settings?.cooldownMinutes ?? 10;
    const maxAdvance = settings?.maxAdvanceBookingDays ?? 60;
    const maxDate = new Date(today.getTime() + maxAdvance * 86_400_000);
    if (dayDate.getTime() > maxDate.getTime())
      return { ...base, closedReason: 'too-far-ahead' };

    const durationOverride = await this.prisma.doctorServiceDuration.findUnique(
      {
        where: { doctorId_serviceId: { doctorId, serviceId } },
      },
    );
    const durationMin =
      durationOverride?.durationMin ?? service.defaultDurationMin;

    // ------------------------------------------------- replacement shifts
    const dayStart = dayDate;
    const dayEnd = new Date(dayDate.getTime() + 86_400_000);
    const replacement = await this.prisma.replacementShift.findFirst({
      where: { replacedDoctorId: doctorId, date: dayDate },
      include: {
        replacementDoctor: {
          select: { id: true, firstName: true, lastName: true, isActive: true },
        },
      },
    });

    let actingDoctorId = doctorId;
    let coveredBy: DayAvailability['coveredBy'];
    let overrideWindow: MinuteWindow | null = null;

    if (replacement && replacement.replacementDoctor.isActive) {
      actingDoctorId = replacement.replacementDoctor.id;
      coveredBy = {
        id: replacement.replacementDoctor.id,
        firstName: replacement.replacementDoctor.firstName,
        lastName: replacement.replacementDoctor.lastName,
      };
      if (
        replacement.startMinute != null &&
        replacement.endMinute != null
      ) {
        overrideWindow = {
          start: replacement.startMinute,
          end: replacement.endMinute,
        };
      }
    }

    // ------------------------------------------------------- clinic hours
    const dow = dayOfWeekUtc(dayDate);
    const clinicHour = await this.prisma.clinicOpeningHour.findUnique({
      where: {
        settingsId_dayOfWeek: { settingsId: 'clinic', dayOfWeek: dow },
      },
    });
    if (!clinicHour || !clinicHour.isOpen) {
      return {
        ...base,
        actingDoctorId,
        coveredBy,
        durationMin,
        closedReason: 'clinic-closed',
      };
    }

    // ------------------------------------------------ exceptions (day scope)
    const exceptions = await this.prisma.scheduleException.findMany({
      where: {
        OR: [{ doctorId: actingDoctorId }, { doctorId: null }],
        startDate: { lte: dayDate },
        endDate: { gte: dayDate },
      },
    });

    for (const ex of exceptions) {
      if (ex.type === 'HOLIDAY') {
        return {
          ...base,
          actingDoctorId,
          coveredBy,
          durationMin,
          closedReason: 'holiday',
        };
      }
      if (ex.type === 'UNAVAILABLE') {
        return {
          ...base,
          actingDoctorId,
          coveredBy,
          durationMin,
          closedReason: 'unavailable',
        };
      }
    }

    const tempChange = exceptions.find(
      (ex) =>
        ex.type === 'TEMP_CHANGE' &&
        ex.startMinute != null &&
        ex.endMinute != null,
    );
    if (tempChange && !overrideWindow) {
      overrideWindow = {
        start: tempChange.startMinute as number,
        end: tempChange.endMinute as number,
      };
    }

    const blockWindows: MinuteWindow[] = exceptions
      .filter(
        (ex) =>
          ex.type === 'BLOCK' && ex.startMinute != null && ex.endMinute != null,
      )
      .map((ex) => ({ start: ex.startMinute as number, end: ex.endMinute as number }));

    // ---------------------------------------------------- working window
    let window: MinuteWindow | null = overrideWindow;
    if (!window) {
      const weekly = await this.prisma.weeklySchedule.findUnique({
        where: { doctorId_dayOfWeek: { doctorId: actingDoctorId, dayOfWeek: dow } },
      });
      if (weekly) {
        window = { start: weekly.startMinute, end: weekly.endMinute };
      }
    }
    if (!window) {
      return {
        ...base,
        actingDoctorId,
        coveredBy,
        durationMin,
        closedReason: 'no-schedule',
      };
    }

    // Intersect with clinic opening hours.
    const clinicOpen = clinicHour.openMinute ?? 0;
    const clinicClose = clinicHour.closeMinute ?? 1440;
    window = {
      start: Math.max(window.start, clinicOpen),
      end: Math.min(window.end, clinicClose),
    };
    if (window.end <= window.start) {
      return {
        ...base,
        actingDoctorId,
        coveredBy,
        durationMin,
        closedReason: 'no-schedule',
      };
    }

    // Breaks from the weekly schedule (only when not overridden).
    if (!overrideWindow) {
      const weekly = await this.prisma.weeklySchedule.findUnique({
        where: { doctorId_dayOfWeek: { doctorId: actingDoctorId, dayOfWeek: dow } },
      });
      if (
        weekly?.breakStartMinute != null &&
        weekly?.breakEndMinute != null
      ) {
        blockWindows.push({
          start: weekly.breakStartMinute,
          end: weekly.breakEndMinute,
        });
      }
    }

    // ------------------------------------------------------ booked slots
    const appointments = await this.prisma.appointment.findMany({
      where: {
        doctorId: actingDoctorId,
        startsAt: { gte: dayStart, lt: dayEnd },
        status: { in: [...ACTIVE_STATUSES] },
      },
      select: { startsAt: true, endsAt: true },
    });
    const booked: MinuteWindow[] = appointments.map((a) => ({
      start:
        a.startsAt.getUTCHours() * 60 + a.startsAt.getUTCMinutes(),
      end: a.endsAt.getUTCHours() * 60 + a.endsAt.getUTCMinutes(),
    }));

    // ---------------------------------------------------------- compute
    const computed = computeDaySlots({
      window,
      unavailableWindows: blockWindows,
      booked,
      durationMin,
      cooldownMin,
    });

    const slots: AvailabilitySlot[] = computed.map((s) => ({
      startsAt: dateAtMinutes(date, s.start).toISOString(),
      endsAt: dateAtMinutes(date, s.end).toISOString(),
      available: s.available,
      ...(s.reason ? { reason: s.reason } : {}),
    }));

    return {
      ...base,
      actingDoctorId,
      coveredBy,
      durationMin,
      status: 'open',
      slots,
    };
  }

  /**
   * Re-validate that a specific start time is bookable for a doctor+service
   * (used by the booking service — never trust client-side slot selection).
   */
  async validateSlot(
    doctorId: string,
    serviceId: string,
    startsAt: Date,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const day = dateKey(startsAt);
    const availability = await this.getDaySlots(doctorId, serviceId, day);
    if (availability.status === 'closed') {
      return { ok: false, reason: availability.closedReason ?? 'closed' };
    }
    const iso = startsAt.toISOString();
    const slot = availability.slots.find((s) => s.startsAt === iso);
    if (!slot) return { ok: false, reason: 'not-a-valid-slot' };
    if (!slot.available) return { ok: false, reason: slot.reason ?? 'unavailable' };
    return { ok: true };
  }
}