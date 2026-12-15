import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AvailabilityService } from '../appointments/availability.service.js';
import { addMinutes, dateKey } from '../appointments/time.utils.js';

const SLOT_HOLDING_STATUSES = ['PENDING', 'CONFIRMED', 'COMPLETED', 'NO_SHOW'] as const;

@Injectable()
export class WaitlistService {
  private readonly logger = new Logger(WaitlistService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  /** Mark overdue NOTIFIED entries as EXPIRED (lazy sweep). */
  async sweepExpired(): Promise<number> {
    const result = await this.prisma.waitlistEntry.updateMany({
      where: { status: 'NOTIFIED', claimExpiresAt: { lt: new Date() } },
      data: { status: 'EXPIRED' },
    });
    return result.count;
  }

  /**
   * A cancelled/rejected appointment freed a slot: find the first eligible
   * WAITING entry (doctor/service flexible or matching, preferred date
   * matching) and offer them the slot with a time-limited claim token.
   * Triggered by the "appointment.slot_freed" event (spec §14).
   */
  @OnEvent('appointment.slot_freed')
  async onSlotFreed(payload: { appointmentId: string }): Promise<void> {
    try {
      await this.notifyMatching(payload.appointmentId);
    } catch (error) {
      // Never break the cancellation flow because of waitlist matching.
      this.logger.error(
        `Waitlist matching failed for ${payload.appointmentId}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async notifyMatching(appointmentId: string): Promise<void> {
    const appt = await this.prisma.appointment.findUnique({
      where: { id: appointmentId },
    });
    if (!appt) return;
    if (appt.startsAt.getTime() <= Date.now()) return; // past slot is useless

    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
      select: { waitlistClaimExpiryMinutes: true },
    });
    const expiryMin = settings?.waitlistClaimExpiryMinutes ?? 60;

    // Small queue: fetch recent WAITING entries and filter in memory
    // (doctor/service flexible-or-matching + preferred date match).
    const candidates = await this.prisma.waitlistEntry.findMany({
      where: { status: 'WAITING' },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    const dayKey = dateKey(appt.startsAt);
    const eligible = candidates.filter(
      (e) =>
        (e.doctorId == null || e.doctorId === appt.doctorId) &&
        (e.serviceId == null || e.serviceId === appt.serviceId) &&
        (e.preferredDates.length === 0 ||
          e.preferredDates.some((d) => dateKey(d) === dayKey)),
    );
    const entry = eligible[0];
    if (!entry) return;

    const claimToken = randomBytes(24).toString('base64url');
    await this.prisma.waitlistEntry.update({
      where: { id: entry.id },
      data: {
        status: 'NOTIFIED',
        notifiedAt: new Date(),
        claimToken,
        claimExpiresAt: new Date(Date.now() + expiryMin * 60_000),
        proposedStartsAt: appt.startsAt,
        matchedAppointmentId: appt.id,
      },
    });

    const appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';
    await this.notifications.notify({
      userId: entry.patientId,
      guestEmail: entry.guestEmail,
      type: 'waitlist.slot_available',
      data: {
        waitlistEntryId: entry.id,
        proposedStartsAt: appt.startsAt.toISOString(),
      },
      email: {
        subject:
          "Carevia — A slot matches your waitlist / Un créneau correspond à votre liste d'attente",
        text:
          `A slot opened on ${appt.startsAt.toISOString()}. ` +
          `Claim it within ${expiryMin} minutes:\n` +
          `${appUrl}/waitlist/claim?token=${claimToken}\n\n` +
          `If you are no longer interested, ignore this email.\n`,
      },
    });

    await this.audit.log({
      actorLabel: 'system',
      action: 'waitlist.slot_notified',
      entityType: 'WaitlistEntry',
      entityId: entry.id,
      details: { appointmentId, expiresMinutes: expiryMin },
    });
  }

  /**
   * Claim a notified slot (spec §14): transactional, per-doctor advisory
   * lock, conditional status transition (one claimer wins), authoritative
   * overlap + cooldown re-check.
   */
  async claim(claimToken: string) {
    const entry = await this.prisma.waitlistEntry.findUnique({
      where: { claimToken },
      include: { matchedAppointment: true },
    });
    if (!entry || entry.status !== 'NOTIFIED' || !entry.matchedAppointment) {
      throw new NotFoundException('Claim not found or already used');
    }
    if (!entry.claimExpiresAt || entry.claimExpiresAt.getTime() < Date.now()) {
      await this.prisma.waitlistEntry.update({
        where: { id: entry.id },
        data: { status: 'EXPIRED' },
      });
      throw new ConflictException('Claim expired');
    }

    const source = entry.matchedAppointment;
    const doctorId = source.doctorId;
    const serviceId = source.serviceId;
    const startsAt = source.startsAt;

    const [service, durationOverride] = await this.prisma.$transaction([
      this.prisma.service.findUnique({
        where: { id: serviceId },
        select: { id: true, autoConfirm: true, defaultDurationMin: true },
      }),
      this.prisma.doctorServiceDuration.findUnique({
        where: { doctorId_serviceId: { doctorId, serviceId } },
      }),
    ]);
    if (!service) throw new NotFoundException('Service not found');
    const durationMin =
      durationOverride?.durationMin ?? service.defaultDurationMin;
    const endsAt = addMinutes(startsAt, durationMin);

    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
      select: { cooldownMinutes: true },
    });
    const cooldownMin = settings?.cooldownMinutes ?? 10;

    const reference = randomBytes(12).toString('base64url');
    const status = service.autoConfirm ? 'CONFIRMED' : 'PENDING';

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${doctorId}))`;

      // One claimer wins: conditional transition under the lock.
      const claimed = await tx.waitlistEntry.updateMany({
        where: { id: entry.id, status: 'NOTIFIED' },
        data: { status: 'CLAIMED' },
      });
      if (claimed.count === 0) {
        throw new ConflictException('This slot was already claimed');
      }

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
        throw new ConflictException(
          'Slot was taken while you were claiming — it is no longer available',
        );
      }

      const cooldownConflict = await tx.appointment.findFirst({
        where: {
          doctorId,
          status: { in: [...SLOT_HOLDING_STATUSES] },
          startsAt: { lt: addMinutes(endsAt, cooldownMin) },
          endsAt: { gt: addMinutes(startsAt, -cooldownMin) },
        },
        select: { id: true },
      });
      if (cooldownConflict) {
        throw new ConflictException(
          `Cooldown rule: appointments need a ${cooldownMin}-minute gap`,
        );
      }

      await tx.appointment.create({
        data: {
          reference,
          patientId: entry.patientId,
          guestFullName: entry.guestFullName,
          guestEmail: entry.guestEmail,
          guestPhone: entry.guestPhone,
          doctorId,
          serviceId,
          startsAt,
          endsAt,
          status,
        },
      });
    });

    await this.audit.log({
      actorLabel: entry.patientId ? `patient:${entry.patientId}` : 'guest',
      action: 'waitlist.claimed',
      entityType: 'WaitlistEntry',
      entityId: entry.id,
      details: { reference, doctorId, serviceId },
    });

    await this.notifications.notify({
      userId: entry.patientId,
      guestEmail: entry.guestEmail,
      type: 'appointment.confirmed',
      data: { reference, fromWaitlist: true },
      email: {
        subject: 'Carevia — Slot claimed / Créneau réservé',
        text:
          `Your waitlist slot is booked (reference ${reference}).\n` +
          `Status: ${status === 'CONFIRMED' ? 'confirmed' : 'pending approval'}.\n`,
      },
    });

    return { reference, status };
  }

  async listForStaff(status?: string) {
    await this.sweepExpired();
    return this.prisma.waitlistEntry.findMany({
      where: status ? { status: status as never } : {},
      orderBy: [{ status: 'asc' }, { createdAt: 'asc' }],
      include: {
        service: { select: { id: true, nameFr: true, nameEn: true } },
        doctor: { select: { id: true, firstName: true, lastName: true } },
        patient: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  async join(input: {
    patientId?: string;
    guestFullName?: string;
    guestEmail?: string;
    guestPhone?: string;
    serviceId?: string;
    doctorId?: string;
    preferredDates?: Date[];
    preferredTimes?: string[];
  }) {
    if (input.serviceId) {
      const service = await this.prisma.service.findUnique({
        where: { id: input.serviceId },
        select: { id: true, isActive: true },
      });
      if (!service || !service.isActive) {
        throw new NotFoundException('Service not found');
      }
    }
    if (input.doctorId) {
      const doctor = await this.prisma.doctor.findUnique({
        where: { id: input.doctorId },
        select: { id: true, isActive: true },
      });
      if (!doctor || !doctor.isActive) {
        throw new NotFoundException('Doctor not found');
      }
    }
    return this.prisma.waitlistEntry.create({
      data: {
        patientId: input.patientId ?? null,
        guestFullName: input.guestFullName ?? null,
        guestEmail: input.guestEmail ?? null,
        guestPhone: input.guestPhone ?? null,
        serviceId: input.serviceId ?? null,
        doctorId: input.doctorId ?? null,
        preferredDates: input.preferredDates ?? [],
        preferredTimes: input.preferredTimes ?? [],
      },
      select: { id: true, status: true },
    });
  }

  async withdrawOwn(entryId: string, patientId: string) {
    const entry = await this.prisma.waitlistEntry.findFirst({
      where: { id: entryId, patientId },
    });
    if (!entry) throw new NotFoundException('Waitlist entry not found');
    if (entry.status !== 'WAITING') {
      throw new ConflictException('Only WAITING entries can be withdrawn');
    }
    await this.prisma.waitlistEntry.delete({ where: { id: entryId } });
    return { ok: true };
  }

  async staffRemove(entryId: string) {
    try {
      await this.prisma.waitlistEntry.delete({ where: { id: entryId } });
      return { ok: true };
    } catch (error) {
      // P2025 = not found
      if (
        error instanceof Error &&
        'code' in error &&
        (error as { code?: string }).code === 'P2025'
      ) {
        throw new NotFoundException('Waitlist entry not found');
      }
      throw error;
    }
  }

  async listMine(patientId: string) {
    return this.prisma.waitlistEntry.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
      include: {
        service: { select: { nameFr: true, nameEn: true } },
        doctor: { select: { firstName: true, lastName: true } },
      },
    });
  }
}