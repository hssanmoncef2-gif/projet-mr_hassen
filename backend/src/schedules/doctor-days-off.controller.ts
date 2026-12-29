import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, RequirePermissions, type AuthUser } from '../common/decorators/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';

const dayOffSchema = z.object({ doctorId: z.string().min(1), date: z.iso.date() });

@Controller('doctor-days-off')
@RequirePermissions('APPOINTMENTS_MANAGE')
export class DoctorDaysOffController {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private checkDoctor(user: AuthUser, doctorId: string) {
    if (user.doctorId && user.doctorId !== doctorId) throw new ForbiddenException('You can only manage your own days off');
  }

  @Get()
  async list(@Query('doctorId') doctorId: string, @Query('from') from: string, @Query('to') to: string, @CurrentUser() user: AuthUser) {
    this.checkDoctor(user, doctorId);
    const rows = await this.prisma.scheduleException.findMany({
      where: { doctorId, type: 'UNAVAILABLE', startDate: { lte: new Date(`${to}T00:00:00Z`) }, endDate: { gte: new Date(`${from}T00:00:00Z`) } },
      orderBy: { startDate: 'asc' },
    });
    return rows.map(({ id, startDate }) => ({ id, date: startDate.toISOString().slice(0, 10) }));
  }

  @Post()
  async create(@Body({ schema: dayOffSchema }) body: z.infer<typeof dayOffSchema>, @CurrentUser() user: AuthUser) {
    this.checkDoctor(user, body.doctorId);
    const start = new Date(`${body.date}T00:00:00Z`);
    if (start.getTime() < new Date().setUTCHours(0, 0, 0, 0)) throw new ConflictException('Choose today or a future date');
    const end = new Date(start.getTime() + 86_400_000);
    const doctor = await this.prisma.doctor.findUnique({ where: { id: body.doctorId }, select: { id: true } });
    if (!doctor) throw new NotFoundException('Doctor not found');
    const appointments = await this.prisma.appointment.count({ where: { doctorId: body.doctorId, startsAt: { gte: start, lt: end }, status: { in: ['PENDING', 'CONFIRMED'] } } });
    if (appointments) throw new ConflictException('Move existing appointments before taking this day off');
    const existing = await this.prisma.scheduleException.findFirst({ where: { doctorId: body.doctorId, type: 'UNAVAILABLE', startDate: { lte: start }, endDate: { gte: start } } });
    if (existing) return { id: existing.id, date: body.date };
    const row = await this.prisma.scheduleException.create({ data: { doctorId: body.doctorId, type: 'UNAVAILABLE', startDate: start, endDate: start, createdById: user.id } });
    await this.audit.log({ actorId: user.id, action: 'schedule.day_off_created', entityType: 'ScheduleException', entityId: row.id, details: { doctorId: body.doctorId, date: body.date } });
    return { id: row.id, date: body.date };
  }

  @Delete(':id')
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const row = await this.prisma.scheduleException.findUnique({ where: { id } });
    if (!row || row.type !== 'UNAVAILABLE' || !row.doctorId) throw new NotFoundException('Day off not found');
    this.checkDoctor(user, row.doctorId);
    await this.prisma.scheduleException.delete({ where: { id } });
    await this.audit.log({ actorId: user.id, action: 'schedule.day_off_removed', entityType: 'ScheduleException', entityId: id });
    return { ok: true };
  }
}
