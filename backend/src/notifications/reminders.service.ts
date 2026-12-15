import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

/**
 * Appointment reminders (spec §18): 24h-before (admin-configurable lead)
 * notifications for confirmed appointments. Runs every 15 minutes; each
 * appointment is reminded at most once (deduplicated by an existing
 * appointment.reminder notification). Gated by the notifyReminders toggle.
 */
@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /** Pure helper (unit-tested): reminder window for a given now + lead. */
  static reminderWindow(nowMs: number, leadHours: number) {
    const leadMs = leadHours * 3_600_000;
    return {
      from: new Date(nowMs + leadMs - 15 * 60_000),
      to: new Date(nowMs + leadMs),
    };
  }

  @Cron('*/15 * * * *')
  async sendReminders(): Promise<void> {
    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
    });
    if (!settings?.notifyReminders) return;

    const leadHours = settings.reminderLeadHours ?? 24;
    const { from, to } = RemindersService.reminderWindow(
      Date.now(),
      leadHours,
    );

    const appointments = await this.prisma.appointment.findMany({
      where: {
        status: 'CONFIRMED',
        startsAt: { gte: from, lte: to },
      },
      include: {
        doctor: { select: { firstName: true, lastName: true } },
        service: { select: { nameFr: true, nameEn: true } },
        patient: { select: { firstName: true, lastName: true, language: true } },
      },
    });

    let sent = 0;
    for (const appointment of appointments) {
      const already = await this.prisma.notification.findFirst({
        where: { appointmentId: appointment.id, type: 'appointment.reminder' },
        select: { id: true },
      });
      if (already) continue;

      const startsAt = appointment.startsAt;
      const when = `${startsAt.toISOString().slice(0, 16).replace('T', ' ')} (UTC/clinic time)`;
      const lang = appointment.patient?.language === 'en' ? 'en' : 'fr';
      const doctorName = `Dr ${appointment.doctor.firstName} ${appointment.doctor.lastName}`;
      const serviceName =
        lang === 'en' ? appointment.service.nameEn : appointment.service.nameFr;

      await this.notifications.notify({
        userId: appointment.patientId,
        guestEmail: appointment.guestEmail,
        type: 'appointment.reminder',
        appointmentId: appointment.id,
        data: {
          reference: appointment.reference,
          startsAt: startsAt.toISOString(),
        },
        email: {
          subject:
            lang === 'en'
              ? 'Carevia — Appointment reminder / Rappel de rendez-vous'
              : 'Carevia — Rappel de rendez-vous',
          text:
            lang === 'en'
              ? `Reminder: your ${serviceName} appointment with ${doctorName} is on ${when}. Reference: ${appointment.reference}.`
              : `Rappel : votre rendez-vous ${serviceName} avec ${doctorName} est prévu le ${when}. Référence : ${appointment.reference}.`,
        },
      });
      sent += 1;
    }

    if (sent > 0) {
      this.logger.log(`[reminders] sent ${sent} reminder(s)`);
    }
  }
}