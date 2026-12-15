import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';

/** Which admin notification toggle gates the email for a notification type. */
const EMAIL_TOGGLE: Record<string, 'notifyOnConfirm' | 'notifyOnChange' | 'notifyOnCancel' | 'notifyReminders'> = {
  'appointment.confirmed': 'notifyOnConfirm',
  'appointment.pending': 'notifyOnConfirm',
  'appointment.changed': 'notifyOnChange',
  'appointment.rescheduled': 'notifyOnChange',
  'appointment.cancelled': 'notifyOnCancel',
  'appointment.rejected': 'notifyOnCancel',
  'appointment.completed': 'notifyOnChange',
  'appointment.no_show': 'notifyOnChange',
  'appointment.reminder': 'notifyReminders',
  'waitlist.slot_available': 'notifyOnChange',
  'booking_request.update': 'notifyOnChange',
};

export interface NotifyInput {
  userId?: string | null;
  guestEmail?: string | null;
  type: string;
  appointmentId?: string | null;
  data?: Record<string, unknown>;
  email: { subject: string; text: string } | null;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /**
   * Creates an in-app notification and (when the matching admin toggle is on
   * and a recipient exists) sends the email. Email delivery failures are
   * recorded, never thrown: notification problems must not break bookings.
   */
  async notify(input: NotifyInput): Promise<void> {
    await this.prisma.notification.create({
      data: {
        userId: input.userId ?? null,
        guestEmail: input.guestEmail ?? null,
        appointmentId: input.appointmentId ?? null,
        type: input.type,
        data: (input.data ?? {}) as never,
      },
    });

    const toggle = EMAIL_TOGGLE[input.type];
    if (!input.email || !toggle) return;

    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: 'clinic' },
    });
    const enabled = settings ? Boolean(settings[toggle]) : true;
    if (!enabled) return;

    const to = input.userId
      ? await this.emailForUser(input.userId)
      : input.guestEmail;
    if (!to) return;

    try {
      await this.mail.send({ to, subject: input.email.subject, text: input.email.text });
    } catch (error) {
      this.logger.error(
        `Notification email failed (${input.type} -> ${to})`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }

  private async emailForUser(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, isActive: true },
    });
    return user?.isActive ? user.email : null;
  }
}