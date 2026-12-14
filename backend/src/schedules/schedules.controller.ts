import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service.js';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  exceptionCreateSchema,
  exceptionUpdateSchema,
  replacementCreateSchema,
  weeklyScheduleUpdateSchema,
  type ExceptionCreateDto,
  type ExceptionUpdateDto,
  type ReplacementCreateDto,
  type WeeklyScheduleUpdateDto,
} from './schemas.js';

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

@ApiTags('schedules')
@Controller()
@RequirePermissions('SCHEDULES_MANAGE')
export class SchedulesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------- full schedule

  @Get('doctors/:id/schedule')
  @ApiOperation({ summary: 'Doctor schedule: weekly, exceptions, replacements, durations' })
  async fullSchedule(@Param('id') doctorId: string) {
    const [doctor, weeklySchedules, scheduleExceptions, replacements, durations] =
      await this.prisma.$transaction([
        this.prisma.doctor.findUnique({
          where: { id: doctorId },
          select: { id: true, firstName: true, lastName: true },
        }),
        this.prisma.weeklySchedule.findMany({
          where: { doctorId },
          orderBy: { dayOfWeek: 'asc' },
        }),
        this.prisma.scheduleException.findMany({
          where: {
            OR: [{ doctorId }, { doctorId: null }],
            endDate: { gte: new Date() },
          },
          orderBy: { startDate: 'asc' },
        }),
        this.prisma.replacementShift.findMany({
          where: {
            OR: [{ replacedDoctorId: doctorId }, { replacementDoctorId: doctorId }],
            date: { gte: new Date() },
          },
          orderBy: { date: 'asc' },
        }),
        this.prisma.doctorServiceDuration.findMany({
          where: { doctorId },
          include: {
            service: { select: { id: true, slug: true, nameFr: true, nameEn: true } },
          },
        }),
      ]);
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }
    return { doctor, weeklySchedules, scheduleExceptions, replacements, durations };
  }

  // ----------------------------------------------------------- weekly schedule

  @Put('doctors/:id/weekly-schedule')
  @ApiOperation({ summary: 'Replace the doctor full weekly schedule' })
  async putWeekly(
    @Param('id') doctorId: string,
    @Body({ schema: weeklyScheduleUpdateSchema }) body: WeeklyScheduleUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const days = body.days;
    const uniqueDays = new Set(days.map((d) => d.dayOfWeek));
    if (uniqueDays.size !== days.length) {
      throw new BadRequestException('Duplicate dayOfWeek in schedule');
    }

    const doctor = await this.prisma.doctor.findUnique({
      where: { id: doctorId },
      select: { id: true },
    });
    if (!doctor) {
      throw new NotFoundException('Doctor not found');
    }

    try {
      await this.prisma.$transaction([
        this.prisma.weeklySchedule.deleteMany({ where: { doctorId } }),
        this.prisma.weeklySchedule.createMany({
          data: days.map((d) => ({
            doctorId,
            dayOfWeek: d.dayOfWeek,
            startMinute: d.startMinute,
            endMinute: d.endMinute,
            breakStartMinute: d.breakStartMinute ?? null,
            breakEndMinute: d.breakEndMinute ?? null,
          })),
        }),
      ]);
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.weekly_replaced',
        entityType: 'Doctor',
        entityId: doctorId,
        details: { days: days.length },
      });
      return { ok: true, days: days.length };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  // --------------------------------------------------------------- exceptions

  @Get('schedule-exceptions')
  @ApiOperation({ summary: 'List exceptions (filter by doctorId or all)' })
  async listExceptions(
    @Query('doctorId') doctorId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.prisma.scheduleException.findMany({
      where: {
        ...(doctorId ? { doctorId } : {}),
        ...(from || to
          ? {
              endDate: { ...(from ? { gte: toDateOnly(from) } : {}) },
              startDate: { ...(to ? { lte: toDateOnly(to) } : {}) },
            }
          : {}),
      },
      orderBy: { startDate: 'asc' },
      include: {
        doctor: { select: { id: true, firstName: true, lastName: true } },
      },
    });
  }

  @Post('schedule-exceptions')
  @ApiOperation({ summary: 'Create holiday/unavailable/block/temp-change exception' })
  async createException(
    @Body({ schema: exceptionCreateSchema }) body: ExceptionCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const exception = await this.prisma.scheduleException.create({
        data: {
          doctorId: body.doctorId ?? null,
          type: body.type,
          startDate: toDateOnly(body.startDate),
          endDate: toDateOnly(body.endDate),
          startMinute: body.startMinute ?? null,
          endMinute: body.endMinute ?? null,
          note: body.note ?? null,
          createdById: user.id,
        },
      });
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.exception_created',
        entityType: 'ScheduleException',
        entityId: exception.id,
        details: { type: body.type, doctorId: body.doctorId ?? null },
      });
      return exception;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch('schedule-exceptions/:id')
  @ApiOperation({ summary: 'Update exception' })
  async updateException(
    @Param('id') id: string,
    @Body({ schema: exceptionUpdateSchema }) body: ExceptionUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const data: Record<string, unknown> = { ...body };
    if (body.startDate) data.startDate = toDateOnly(body.startDate);
    if (body.endDate) data.endDate = toDateOnly(body.endDate);
    try {
      const exception = await this.prisma.scheduleException.update({
        where: { id },
        data,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.exception_updated',
        entityType: 'ScheduleException',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return exception;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete('schedule-exceptions/:id')
  @ApiOperation({ summary: 'Delete exception' })
  async deleteException(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      await this.prisma.scheduleException.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.exception_deleted',
        entityType: 'ScheduleException',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  // ------------------------------------------------------ replacement shifts

  @Get('replacement-shifts')
  @ApiOperation({ summary: 'List replacement shifts' })
  async listReplacements(
    @Query('doctorId') doctorId?: string,
    @Query('date') date?: string,
  ) {
    return this.prisma.replacementShift.findMany({
      where: {
        ...(doctorId
          ? {
              OR: [
                { replacedDoctorId: doctorId },
                { replacementDoctorId: doctorId },
              ],
            }
          : {}),
        ...(date ? { date: toDateOnly(date) } : {}),
      },
      orderBy: { date: 'asc' },
      include: {
        replacedDoctor: { select: { id: true, firstName: true, lastName: true } },
        replacementDoctor: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });
  }

  @Post('replacement-shifts')
  @ApiOperation({ summary: 'Doctor B covers for doctor A on a date' })
  async createReplacement(
    @Body({ schema: replacementCreateSchema }) body: ReplacementCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const shift = await this.prisma.replacementShift.create({
        data: {
          date: toDateOnly(body.date),
          replacedDoctorId: body.replacedDoctorId,
          replacementDoctorId: body.replacementDoctorId,
          startMinute: body.startMinute ?? null,
          endMinute: body.endMinute ?? null,
          note: body.note ?? null,
        },
      });
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.replacement_created',
        entityType: 'ReplacementShift',
        entityId: shift.id,
        details: {
          date: body.date,
          replacedDoctorId: body.replacedDoctorId,
          replacementDoctorId: body.replacementDoctorId,
        },
      });
      return shift;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete('replacement-shifts/:id')
  @ApiOperation({ summary: 'Delete replacement shift' })
  async deleteReplacement(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      await this.prisma.replacementShift.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'schedule.replacement_deleted',
        entityType: 'ReplacementShift',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}