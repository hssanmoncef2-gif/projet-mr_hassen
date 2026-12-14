import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service.js';

/**
 * Minimal email service (Phase 2 foundation).
 *
 * Dev mode (no SMTP_HOST configured): emails are captured into the
 * EmailMessage table with status CAPTURED and logged — they are NEVER sent,
 * and the app never pretends delivery (spec §18).
 *
 * Phase 5 extends this with real SMTP delivery and FR/EN templates.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async send(input: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<void> {
    const host = this.config.get<string>('SMTP_HOST');

    if (!host) {
      await this.prisma.emailMessage.create({
        data: {
          to: input.to,
          subject: input.subject,
          textBody: input.text,
          htmlBody: input.html ?? null,
          status: 'CAPTURED',
        },
      });
      this.logger.log(
        `[email:captured] to=${input.to} subject="${input.subject}"`,
      );
      return;
    }

    // SMTP delivery arrives in Phase 5; fail loudly rather than silently
    // dropping mail if someone configures SMTP early.
    await this.prisma.emailMessage.create({
      data: {
        to: input.to,
        subject: input.subject,
        textBody: input.text,
        htmlBody: input.html ?? null,
        status: 'FAILED',
        error: 'SMTP delivery not implemented until Phase 5',
      },
    });
    this.logger.warn(
      `SMTP configured but delivery not implemented yet; email to ${input.to} marked FAILED`,
    );
  }
}