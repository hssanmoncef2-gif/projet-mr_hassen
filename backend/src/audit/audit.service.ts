import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  actorId?: string | null;
  /** Used when there is no staff actor: "system", "guest", "patient:<id>" */
  actorLabel?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  appointmentId?: string | null;
  details?: Prisma.InputJsonValue | null;
}

/**
 * Append-only audit trail (spec §11/§15).
 *
 * Writes are best-effort: an audit failure is logged but never rolls back or
 * blocks the business operation. Sensitive mutations may also write inside
 * their own transaction when stronger guarantees are required.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: entry.actorId ?? null,
          actorLabel: entry.actorLabel ?? null,
          action: entry.action,
          entityType: entry.entityType,
          entityId: entry.entityId ?? null,
          appointmentId: entry.appointmentId ?? null,
          details: entry.details ?? Prisma.DbNull,
        },
      });
    } catch (error) {
      this.logger.error(
        `Audit write failed for ${entry.action} on ${entry.entityType}:${entry.entityId ?? ''}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}