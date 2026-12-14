import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Put,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service.js';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  openingHoursUpdateSchema,
  settingsUpdateSchema,
  type OpeningHoursUpdateDto,
  type SettingsUpdateDto,
} from './schemas.js';

const CLINIC_ID = 'clinic';

@ApiTags('clinic')
@Controller()
export class ClinicController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get('clinic/public')
  @ApiOperation({ summary: 'Public clinic info for the landing page' })
  async publicInfo() {
    const settings = await this.prisma.clinicSettings.findUnique({
      where: { id: CLINIC_ID },
      include: { openingHours: true },
    });
    if (!settings) return null;
    const {
      cooldownMinutes,
      cancellationDeadlineHours,
      rescheduleDeadlineHours,
      waitlistClaimExpiryMinutes,
      maxAdvanceBookingDays,
      notifyOnConfirm,
      notifyOnChange,
      notifyOnCancel,
      notifyReminders,
      reminderLeadHours,
      ...publicFields
    } = settings;
    return publicFields;
  }

  @Get('settings')
  @RequirePermissions('SETTINGS_MANAGE')
  @ApiOperation({ summary: 'Full clinic settings (admin)' })
  async getSettings() {
    return this.prisma.clinicSettings.findUnique({
      where: { id: CLINIC_ID },
      include: { openingHours: { orderBy: { dayOfWeek: 'asc' } } },
    });
  }

  @Patch('settings')
  @RequirePermissions('SETTINGS_MANAGE')
  @ApiOperation({ summary: 'Update clinic settings and booking rules' })
  async updateSettings(
    @Body({ schema: settingsUpdateSchema }) body: SettingsUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const settings = await this.prisma.clinicSettings.update({
        where: { id: CLINIC_ID },
        data: body,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'settings.updated',
        entityType: 'ClinicSettings',
        entityId: CLINIC_ID,
        details: { fields: Object.keys(body) },
      });
      return settings;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Put('settings/opening-hours')
  @RequirePermissions('SETTINGS_MANAGE')
  @ApiOperation({ summary: 'Replace all 7 opening-hour entries' })
  async updateOpeningHours(
    @Body({ schema: openingHoursUpdateSchema }) body: OpeningHoursUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const days = new Set(body.hours.map((h) => h.dayOfWeek));
    if (days.size !== 7) {
      throw new BadRequestException('Provide exactly one entry per day (0-6)');
    }
    try {
      await this.prisma.$transaction(
        body.hours.map((h) =>
          this.prisma.clinicOpeningHour.upsert({
            where: {
              settingsId_dayOfWeek: { settingsId: CLINIC_ID, dayOfWeek: h.dayOfWeek },
            },
            create: {
              settingsId: CLINIC_ID,
              dayOfWeek: h.dayOfWeek,
              isOpen: h.isOpen,
              openMinute: h.isOpen ? (h.openMinute ?? 0) : null,
              closeMinute: h.isOpen ? (h.closeMinute ?? 0) : null,
            },
            update: {
              isOpen: h.isOpen,
              openMinute: h.isOpen ? (h.openMinute ?? 0) : null,
              closeMinute: h.isOpen ? (h.closeMinute ?? 0) : null,
            },
          }),
        ),
      );
      await this.audit.log({
        actorId: user.id,
        action: 'settings.opening_hours_updated',
        entityType: 'ClinicSettings',
        entityId: CLINIC_ID,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}