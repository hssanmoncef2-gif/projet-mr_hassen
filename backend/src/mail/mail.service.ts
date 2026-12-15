import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service.js';

export interface MailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/**
 * Email service (spec §18).
 *
 * Dev mode (no SMTP_HOST configured): emails are captured into the
 * EmailMessage table with status CAPTURED and logged — they are NEVER sent,
 * and the app never pretends delivery.
 *
 * SMTP mode (SMTP_HOST configured): delivery via nodemailer; the outcome
 * (SENT / FAILED + error) is recorded in EmailMessage. SMTP credentials
 * come from environment variables only, never from source control.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private smtpHost(): string | undefined {
    return this.config.get<string>('SMTP_HOST') || undefined;
  }

  private getTransporter(): Transporter {
    if (!this.transporter) {
      const port = Number(this.config.get<string>('SMTP_PORT') ?? 587);
      const user = this.config.get<string>('SMTP_USER') || undefined;
      const pass = this.config.get<string>('SMTP_PASS') || undefined;
      this.transporter = createTransport({
        host: this.smtpHost(),
        port,
        secure: port === 465,
        auth: user && pass ? { user, pass } : undefined,
      });
    }
    return this.transporter;
  }

  async send(input: MailInput): Promise<void> {
    if (!this.smtpHost()) {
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

    const from =
      this.config.get<string>('MAIL_FROM') ??
      this.config.get<string>('SMTP_FROM') ??
      'Carevia <no-reply@carevia.local>';
    try {
      await this.getTransporter().sendMail({
        from,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      await this.prisma.emailMessage.create({
        data: {
          to: input.to,
          subject: input.subject,
          textBody: input.text,
          htmlBody: input.html ?? null,
          status: 'SENT',
        },
      });
      this.logger.log(`[email:sent] to=${input.to} subject="${input.subject}"`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.emailMessage.create({
        data: {
          to: input.to,
          subject: input.subject,
          textBody: input.text,
          htmlBody: input.html ?? null,
          status: 'FAILED',
          error: message,
        },
      });
      this.logger.error(`[email:failed] to=${input.to}: ${message}`);
    }
  }
}