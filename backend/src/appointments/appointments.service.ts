import { randomBytes } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AvailabilityService } from './availability.service.js';
import { addMinutes, dateKey } from './time.utils.js';

/** Statuses that hold (or consumed) a doctor's time slot. */
const SLOT_HOLDING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'] as const;
/** Statuses a patient may transition from. */
const PATIENT_CANCELLABLE = ['PENDING', 'CONFIRMED'] as const;

export interface CreateBookingInput {
  doctorId: string;
  serviceId: string;
  startsAt: Date;
  // One of:
  patientId?: string;
  guest?: {
    fullName: string;
    email: string;
    phone: string;
  };
  // Staff-created (walk-in) bookings:
  createdByStaffId?: string;
  additionalInfoEnabled?: boolean;
  address?: string;
  emergencyContact?: string;
  extraNotes?: string;
}

export interface BookingResult {
  reference: string;
  status: 'PENDING' | 'CONFIRMED';
  startsAt: Date;
  endsAt: Date;
  doctorId: string;
  serviceId: string;
  autoConfirm: boolean;
}

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly events: EventEmitter2,
  ) {}

  // ---------------------------------------------------------------- booking

  /**
   * Race-safe booking (spec §9):
   *  1. Pre-validate the requested slot against the availability engine.
   *  2. Inside a transaction, take a per-doctor PostgreSQL advisory lock so
   *     concurrent bookings for the same doctor serialize.
   *  3. Re-check overlap + cooldown in the transaction (authoritative).
   *  4. Insert — the DB exclusion constraint is the final guarantee.
   */
  async createBooking(input: CreateBookingInput): Promise<BookingResult> {
    const { doctorId, serviceId, startsAt } = input;

    const [doctor, service, settings] = await this.prisma.$transaction([
      this.prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { id: true, isActive: true, firstName: true, lastName: true },
      }),
      this.prisma.service.findUnique({
        where: { id: serviceId },
        select: {
          id: true,
          isActive: true,
          autoConfirm: true,
          defaultDurationMin: true,
          nameFr: true,
          nameEn: true,
        },
      }),
      this.prisma.clinicSettings.findUnique({
        where: { id: 'clinic' },
        select: { cooldownMinutes: true, allowGuestBooking: true },
      }),
    ]);

    if (!doctor || !doctor.isActive) {
      throw new NotFoundException('Doctor not found');
    }
    if (!service || !service.isActive) {
      throw new NotFoundException('Service not found');
    }
    if (input.guest && settings && !settings.allowGuestBooking) {
      throw new ForbiddenException('Guest booking is disabled');
    }
    if (!input.patientId && !input.guest && !input.createdByStaffId) {
      throw new BadRequestException('Patient, guest, or staff context required');
    }
    if (input.patientId) {
      const patient = await this.prisma.user.findFirst({
        where: { id: input.patientId, type: 'PATIENT', isActive: true },
        select: { id: true },
      });
      if (!patient) throw new NotFoundException('Patient not found');
    }

    if (startsAt.getTime() <= Date.now()) {
      throw new BadRequestException('Appointment time must be in the future');
    }

    const durationMin =
      (
        await this.prisma.doctorServiceDuration.findUnique({
          where: { doctorId_serviceId: { doctorId, serviceId } },
        })
      )?.durationMin ?? service.defaultDurationMin;
    const endsAt = addMinutes(startsAt, durationMin);
    const cooldownMin = settings?.cooldownMinutes ?? 10;

    // Pre-check (fast path; the transaction re-validates authoritatively).
    const slotCheck = await this.availability.validateSlot(
      doctorId,
      serviceId,
      startsAt,
    );
    if (!slotCheck.ok) {
      throw new ConflictException(`Slot not available: ${slotCheck.reason}`);
    }

    const reference = randomBytes(12).toString('base64url');
    const status = service.autoConfirm ? 'CONFIRMED' : 'PENDING';

    const appointment = await this.prisma.$transaction(async (tx) => {
      // Serialize concurrent bookings for this doctor.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${doctorId}))`;

      // Overlap check (authoritative, inside the lock).
      const overlapping = await tx.appointment.findFirst({
        where: {
          doctorId,
          status: { in: [...SLOT_HOLDING_STATUSES] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
        select: { id: true },
      });
      if (overlapping) {
        throw new ConflictException('Slot was just taken — please pick another');
      }

      // Cooldown check: no active appointment within ±cooldown minutes.
      const cooldownConflict = await tx.appointment.findFirst({
        where: {
          doctorId,
          status: { in: [...SLOT_HOLDING_STATUSES] },
          startsAt: { lt: addMinutes(endsAt, cooldownMin) },
          endsAt: { gt: addMinutes(startsAt, -cooldownMin) },
        },
        select: { id: true, startsAt: true, endsAt: true },
      });
      if (cooldownConflict) {
        throw new ConflictException(
          `Cooldown rule: appointments need a ${cooldownMin}-minute gap`,
        );
      }

      return tx.appointment.create({
        data: {
          reference,
          patientId: input.patientId ?? null,
          guestFullName: input.guest?.fullName ?? null,
          guestEmail: input.guest?.email ?? null,
          guestPhone: input.guest?.phone ?? null,
          doctorId,
          serviceId,
          startsAt,
          endsAt,
          status,
          additionalInfoEnabled: input.additionalInfoEnabled ?? false,
          address: input.address ?? null,
          emergencyContact: input.emergencyContact ?? null,
          extraNotes: input.extraNotes ?? null,
          createdByStaffId: input.createdByStaffId ?? null,
          createdByGuest: Boolean(input.guest),
        },
      });
    });

    await this.audit.log({
      actorId: input.createdByStaffId ?? null,
      actorLabel: input.createdByStaffId
        ? null
        : input.patientId
          ? `patient:${input.patientId}`
          : 'guest',
      action: input.createdByStaffId
        ? 'appointment.walk_in_created'
        : 'appointment.created',
      entityType: 'Appointment',
      entityId: appointment.id,
      appointmentId: appointment.id,
      details: {
        reference,
        doctorId,
        serviceId,
        startsAt: startsAt.toISOString(),
        status,
      },
    });

    if (status === 'CONFIRMED') {
      await this.notifications.notify({
        userId: input.patientId ?? null,
        guestEmail: input.guest?.email ?? null,
        type: 'appointment.confirmed',
        appointmentId: appointment.id,
        data: { reference, startsAt: startsAt.toISOString() },
        email: {
          subject: 'Carevia — Appointment confirmed / Rendez-vous confirmé',
          text:
            `Your appointment with Dr ${doctor.firstName} ${doctor.lastName} ` +
            `(${service.nameFr} / ${service.nameEn}) is confirmed for ` +
            `${startsAt.toISOString()}.\nReference: ${reference}\n`,
        },
      });
    } else {
      await this.notifications.notify({
        userId: input.patientId ?? null,
        guestEmail: input.guest?.email ?? null,
        type: 'appointment.pending',
        appointmentId: appointment.id,
        data: { reference, startsAt: startsAt.toISOString() },
        email: {
          subject: 'Carevia — Appointment pending approval / Rendez-vous en attente',
          text:
            `Your appointment request (${service.nameFr} / ${service.nameEn}) ` +
            `with Dr ${doctor.firstName} ${doctor.lastName} for ` +
            `${startsAt.toISOString()} is pending staff approval.\n` +
            `Reference: ${reference}\n`,
        },
      });
    }

    return {
      reference: appointment.reference,
      status: appointment.status as 'PENDING' | 'CONFIRMED',
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      doctorId,
      serviceId,
      autoConfirm: service.autoConfirm,
    };
  }

  // ----------------------------------------------------- guest status lookup

  /**
   * Booking-reference lookup (spec §8). Requires the exact reference AND the
   * email used at booking — no enumeration via predictable IDs.
   */
  async lookupByReference(reference: string, email: string) {
    await this.refreshDeadlines();
    const appointment = await this.prisma.appointment.findUnique({
      where: { reference },
      include: {
        doctor: { select: { firstName: true, lastName: true } },
        service: { select: { nameFr: true, nameEn: true } },
        patient: { select: { email: true } },
      },
    });
    const emailMatches =
      appointment &&
      (appointment.guestEmail?.toLowerCase() === email.toLowerCase() ||
        appointment.patient?.email.toLowerCase() === email.toLowerCase());

    // Same response shape whether or not the reference exists.
    if (!appointment || !emailMatches) {
      return { found: false as const };
    }
    return {
      found: true as const,
      reference: appointment.reference,
      status: appointment.status,
      startsAt: appointment.startsAt,
      endsAt: appointment.endsAt,
      doctor: `Dr ${appointment.doctor.firstName} ${appointment.doctor.lastName}`,
      service: appointment.service.nameFr,
      cancellable:
        PATIENT_CANCELLABLE.includes(appointment.status as never) &&
        appointment.startsAt.getTime() >
          Date.now() + this.deadlineMs('cancellationDeadlineHours'),
    };
  }

  private deadlineMs(field: 'cancellationDeadlineHours' | 'rescheduleDeadlineHours'): number {
    return this._deadlineHours[field] * 3_600_000;
  }

  private _deadlineHours = {
    cancellationDeadlineHours: 24,
    rescheduleDeadlineHours: 24,
  };

  /** Refresh deadline settings from the DB (called by controller flows). */
  async refreshDeadlines(): Promise<void> {
    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
      select: {
        cancellationDeadlineHours: true,
        rescheduleDeadlineHours: true,
      },
    });
    if (settings) {
      this._deadlineHours.cancellationDeadlineHours =
        settings.cancellationDeadlineHours;
      this._deadlineHours.rescheduleDeadlineHours = settings.rescheduleDeadlineHours;
    }
  }

  // -------------------------------------------------------- patient queries

  async listForPatient(patientId: string) {
    return this.prisma.appointment.findMany({
      where: { patientId },
      orderBy: { startsAt: 'desc' },
      include: {
        doctor: { select: { id: true, firstName: true, lastName: true } },
        service: { select: { id: true, nameFr: true, nameEn: true } },
      },
    });
  }

  // ------------------------------------------------------- staff operations

  async checkIn(id: string, actorId: string, doctorId?: string) {
    const checkedInAt = new Date();
    return this.prisma.$transaction(async (tx) => {
      const match = { id, ...(doctorId ? { doctorId } : {}) };
      const { count } = await tx.appointment.updateMany({
        where: { ...match, status: 'CONFIRMED', checkedInAt: null },
        data: { checkedInAt },
      });
      if (!count) {
        const current = await tx.appointment.findFirst({
          where: match, select: { checkedInAt: true, status: true },
        });
        if (!current) throw new NotFoundException('Appointment not found');
        if (current.status !== 'CONFIRMED') throw new ConflictException('Only confirmed appointments can be checked in');
        return { checkedInAt: current.checkedInAt };
      }
      await tx.auditLog.create({ data: {
        actorId, action: 'appointment.checked_in', entityType: 'Appointment',
        entityId: id, appointmentId: id, details: { checkedInAt: checkedInAt.toISOString() },
      } });
      return { checkedInAt };
    });
  }

  async changeStatus(
    id: string,
    actorId: string,
    nextStatus: 'CONFIRMED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW',
    reason?: string,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        doctor: { select: { firstName: true, lastName: true } },
        service: { select: { nameFr: true, nameEn: true } },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');

    const allowed = STATUS_TRANSITIONS[appointment.status];
    if (!allowed?.includes(nextStatus)) {
      throw new ConflictException(
        `Cannot move appointment from ${appointment.status} to ${nextStatus}`,
      );
    }

    const data: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'CANCELLED') data.cancellationReason = reason ?? null;
    if (nextStatus === 'REJECTED') data.rejectionReason = reason ?? null;

    const updated = await this.prisma.appointment.update({
      where: { id },
      data,
    });

    await this.audit.log({
      actorId,
      action: `appointment.status_${nextStatus.toLowerCase()}`,
      entityType: 'Appointment',
      entityId: id,
      appointmentId: id,
      details: {
        from: appointment.status,
        to: nextStatus,
        reason: reason ?? null,
      },
    });

    const typeByStatus: Record<string, string> = {
      CONFIRMED: 'appointment.confirmed',
      CANCELLED: 'appointment.cancelled',
      REJECTED: 'appointment.rejected',
      COMPLETED: 'appointment.completed',
      NO_SHOW: 'appointment.no_show',
    };
    await this.notifications.notify({
      userId: appointment.patientId,
      guestEmail: appointment.guestEmail,
      type: typeByStatus[nextStatus] ?? 'appointment.changed',
      appointmentId: id,
      data: { status: nextStatus, reason: reason ?? null },
      email: {
        subject: `Carevia — Appointment ${nextStatus.toLowerCase()} / Rendez-vous ${nextStatus.toLowerCase()}`,
        text:
          `Your appointment (${appointment.service.nameFr} with ` +
          `Dr ${appointment.doctor.firstName} ${appointment.doctor.lastName}) ` +
          `on ${appointment.startsAt.toISOString()} is now: ${nextStatus}.` +
          (reason ? `\nReason: ${reason}` : ''),
      },
    });

    // A freed slot may match waitlist entries (spec §14). Handled
    // asynchronously by WaitlistService via this event (no circular deps).
    if (nextStatus === 'CANCELLED' || nextStatus === 'REJECTED') {
      this.events.emit('appointment.slot_freed', {
        appointmentId: appointment.id,
      });
    }

    return updated;
  }

  async reschedule(
    id: string,
    actor: { id: string; isStaff: boolean; allowAfterDeadline?: boolean },
    newStartsAt: Date,
    options: { doctorId?: string; serviceId?: string } = {},
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (!['PENDING', 'CONFIRMED'].includes(appointment.status)) {
      throw new ConflictException(
        `Cannot reschedule a ${appointment.status} appointment`,
      );
    }

    await this.refreshDeadlines();
    if (!actor.isStaff && !actor.allowAfterDeadline) {
      // Patient deadline rule (spec §12).
      const hoursBefore =
        (appointment.startsAt.getTime() - Date.now()) / 3_600_000;
      if (hoursBefore < this._deadlineHours.rescheduleDeadlineHours) {
        throw new ForbiddenException(
          `Rescheduling is closed within ${this._deadlineHours.rescheduleDeadlineHours}h of the appointment`,
        );
      }
    }

    const doctorId = options.doctorId ?? appointment.doctorId;
    const serviceId = options.serviceId ?? appointment.serviceId;

    // Validate the target slot (doctor may change — re-validate everything).
    const slotCheck = await this.availability.validateSlot(
      doctorId,
      serviceId,
      newStartsAt,
    );
    if (!slotCheck.ok) {
      throw new ConflictException(`Target slot not available: ${slotCheck.reason}`);
    }

    const durationMin =
      (
        await this.prisma.doctorServiceDuration.findUnique({
          where: { doctorId_serviceId: { doctorId, serviceId } },
        })
      )?.durationMin ??
      (
        await this.prisma.service.findUniqueOrThrow({
          where: { id: serviceId },
          select: { defaultDurationMin: true },
        })
      ).defaultDurationMin;
    const endsAt = addMinutes(newStartsAt, durationMin);

    const updated = await this.prisma.appointment.update({
      where: { id },
      data: {
        startsAt: newStartsAt,
        checkedInAt: null,
        endsAt,
        doctorId,
        serviceId,
        // Status is preserved: a rescheduled PENDING appointment still
        // requires approval; a CONFIRMED one stays confirmed.
      },
    });

    if (actor.isStaff) {
      await this.prisma.bookingRequest.updateMany({
        where: { appointmentId: id, status: { in: ['OPEN', 'OFFERED'] } },
        data: { status: 'CLOSED', proposedStartsAt: null },
      });
    }

    await this.audit.log({
      actorId: actor.id,
      action: 'appointment.rescheduled',
      entityType: 'Appointment',
      entityId: id,
      appointmentId: id,
      details: {
        from: {
          startsAt: appointment.startsAt.toISOString(),
          doctorId: appointment.doctorId,
          serviceId: appointment.serviceId,
        },
        to: {
          startsAt: newStartsAt.toISOString(),
          doctorId,
          serviceId,
        },
      },
    });

    await this.notifications.notify({
      userId: appointment.patientId,
      guestEmail: appointment.guestEmail,
      type: 'appointment.rescheduled',
      appointmentId: id,
      data: { startsAt: newStartsAt.toISOString() },
      email: {
        subject: 'Carevia — Appointment rescheduled / Rendez-vous reporté',
        text:
          `Your appointment is now on ${newStartsAt.toISOString()} ` +
          `(reference ${appointment.reference}).`,
      },
    });

    return updated;
  }

  /** Patient-initiated cancellation with deadline enforcement (spec §12). */
  async cancelByPatient(
    id: string,
    patientId: string,
    reason?: string,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.patientId !== patientId) {
      throw new ForbiddenException('This is not your appointment');
    }
    if (!PATIENT_CANCELLABLE.includes(appointment.status as never)) {
      throw new ConflictException(
        `Cannot cancel a ${appointment.status} appointment`,
      );
    }

    await this.refreshDeadlines();
    const hoursBefore =
      (appointment.startsAt.getTime() - Date.now()) / 3_600_000;
    if (hoursBefore < this._deadlineHours.cancellationDeadlineHours) {
      throw new ForbiddenException(
        `Cancellation is closed within ${this._deadlineHours.cancellationDeadlineHours}h of the appointment — please call the clinic`,
      );
    }

    return this.changeStatus(id, patientId, 'CANCELLED', reason);
  }
}

/** Allowed status transitions (spec §11). */
const STATUS_TRANSITIONS: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED', 'NO_SHOW'],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
  NO_SHOW: [],
};
