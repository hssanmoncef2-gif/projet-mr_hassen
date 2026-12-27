import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentUser,
  Public,
  RequirePermissions,
  RequireUserType,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AppointmentsService } from './appointments.service.js';
import {
  guestBookingSchema,
  lookupSchema,
  patientBookingSchema,
  patientCancelSchema,
  rescheduleSchema,
  staffBookingSchema,
  statusChangeSchema,
  type GuestBookingDto,
  type LookupDto,
  type PatientBookingDto,
  type PatientCancelDto,
  type RescheduleDto,
  type StaffBookingDto,
  type StatusChangeDto,
} from './schemas.js';

const STRICT = { default: { limit: 10, ttl: 60_000 } } as const;

@ApiTags('appointments')
@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly prisma: PrismaService,
  ) {}

  // ---------------------------------------------------------------- public

  @Public()
  @Throttle(STRICT)
  @Post()
  @ApiOperation({ summary: 'Guest booking (no account needed)' })
  async guestBook(
    @Body({ schema: guestBookingSchema }) body: GuestBookingDto,
  ) {
    const result = await this.appointments.createBooking({
      doctorId: body.doctorId,
      serviceId: body.serviceId,
      startsAt: body.startsAt,
      guest: {
        fullName: body.guestFullName,
        email: body.guestEmail,
        phone: body.guestPhone,
      },
      additionalInfoEnabled: body.additionalInfoEnabled,
      address: body.address,
      emergencyContact: body.emergencyContact,
      extraNotes: body.extraNotes,
    });
    return {
      reference: result.reference,
      status: result.status,
      startsAt: result.startsAt,
      endsAt: result.endsAt,
      message:
        result.status === 'CONFIRMED'
          ? 'confirmed'
          : 'pending_approval',
    };
  }

  @RequireUserType('PATIENT')
  @Throttle(STRICT)
  @Post('book')
  @ApiOperation({ summary: 'Authenticated patient booking' })
  async patientBook(
    @CurrentUser() user: AuthUser,
    @Body({ schema: patientBookingSchema }) body: PatientBookingDto,
  ) {
    const result = await this.appointments.createBooking({
      doctorId: body.doctorId,
      serviceId: body.serviceId,
      startsAt: body.startsAt,
      patientId: user.id,
      additionalInfoEnabled: body.additionalInfoEnabled,
      address: body.address,
      emergencyContact: body.emergencyContact,
      extraNotes: body.extraNotes,
    });
    return {
      reference: result.reference,
      status: result.status,
      startsAt: result.startsAt,
      endsAt: result.endsAt,
      message:
        result.status === 'CONFIRMED' ? 'confirmed' : 'pending_approval',
    };
  }

  @Public()
  @Throttle(STRICT)
  @Post('lookup')
  @ApiOperation({
    summary: 'Booking status lookup by reference + email (guests)',
  })
  async lookup(@Body({ schema: lookupSchema }) body: LookupDto) {
    return this.appointments.lookupByReference(body.reference, body.email);
  }

  // --------------------------------------------------------------- patient

  @RequireUserType('PATIENT')
  @Get('me')
  @ApiOperation({ summary: 'Current patient appointments' })
  async myAppointments(@CurrentUser() user: AuthUser) {
    return this.appointments.listForPatient(user.id);
  }

  @RequireUserType('PATIENT')
  @Post(':id/cancel')
  @ApiOperation({ summary: 'Patient cancels own appointment (deadline rule)' })
  async patientCancel(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body({ schema: patientCancelSchema }) body: PatientCancelDto,
  ) {
    return this.appointments.cancelByPatient(id, user.id, body.reason);
  }

  // ----------------------------------------------------------------- staff

  @RequirePermissions('APPOINTMENTS_MANAGE')
  @Post('staff')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Staff creates walk-in appointment' })
  async staffBook(
    @Body({ schema: staffBookingSchema }) body: StaffBookingDto,
    @CurrentUser() user: AuthUser,
  ) {
    if (!body.patientId && !body.guestFullName) {
      throw new ForbiddenException(
        'Walk-in needs either an existing patient or guest details',
      );
    }
    const result = await this.appointments.createBooking({
      doctorId: body.doctorId,
      serviceId: body.serviceId,
      startsAt: body.startsAt,
      patientId: body.patientId,
      guest: body.guestFullName
        ? {
            fullName: body.guestFullName,
            email: body.guestEmail ?? '',
            phone: body.guestPhone ?? '',
          }
        : undefined,
      createdByStaffId: user.id,
      extraNotes: body.extraNotes,
    });
    return {
      id: result.reference,
      reference: result.reference,
      status: result.status,
      startsAt: result.startsAt,
      endsAt: result.endsAt,
    };
  }

  @RequirePermissions('APPOINTMENTS_MANAGE')
  @Get()
  @ApiOperation({ summary: 'Appointment list with filters (staff)' })
  async list(
    @Query('doctorId') doctorId?: string,
    @Query('serviceId') serviceId?: string,
    @Query('status') status?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '100',
  ) {
    const where: Record<string, unknown> = {};
    if (doctorId) where.doctorId = doctorId;
    if (serviceId) where.serviceId = serviceId;
    if (status) where.status = status;
    if (from || to) {
      where.startsAt = {
        ...(from ? { gte: new Date(`${from}T00:00:00.000Z`) } : {}),
        ...(to ? { lt: new Date(`${to}T00:00:00.000Z`) } : {}),
      };
    }
    const take = Math.min(Math.max(Number(pageSize) || 100, 1), 500);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * take;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.appointment.findMany({
        where,
        orderBy: { startsAt: 'asc' },
        skip,
        take,
        include: {
          doctor: { select: { id: true, firstName: true, lastName: true } },
          service: { select: { id: true, nameFr: true, nameEn: true } },
          patient: { select: { id: true, firstName: true, lastName: true } },
        },
      }),
      this.prisma.appointment.count({ where }),
    ]);
    return { items, total, page: Number(page) || 1, pageSize: take };
  }

  @RequirePermissions('APPOINTMENTS_MANAGE')
  @Patch(':id/check-in')
  @ApiOperation({ summary: 'Record the arrival of a confirmed patient' })
  async checkIn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.appointments.checkIn(id, user.id, user.doctorId);
  }

  @RequirePermissions('APPOINTMENTS_MANAGE')
  @Patch(':id/status')
  @ApiOperation({ summary: 'Approve / reject / complete / cancel / no-show' })
  async changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body({ schema: statusChangeSchema }) body: StatusChangeDto,
  ) {
    return this.appointments.changeStatus(id, user.id, body.status, body.reason);
  }

  @RequirePermissions('APPOINTMENTS_MANAGE')
  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Staff reschedule / doctor reassignment' })
  async staffReschedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body({ schema: rescheduleSchema }) body: RescheduleDto,
  ) {
    return this.appointments.reschedule(
      id,
      { id: user.id, isStaff: true },
      body.startsAt,
      { doctorId: body.doctorId, serviceId: body.serviceId },
    );
  }

  // ------------------------------------------------- shared (patient/staff)

  @Patch(':id/reschedule')
  @ApiOperation({ summary: 'Reschedule (patient: own appointment)' })
  async reschedule(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body({ schema: rescheduleSchema }) body: RescheduleDto,
  ) {
    if (user.permissions.includes('APPOINTMENTS_MANAGE')) {
      return this.appointments.reschedule(
        id,
        { id: user.id, isStaff: true },
        body.startsAt,
        { doctorId: body.doctorId, serviceId: body.serviceId },
      );
    }
    // Patients may only reschedule their own appointments, time only.
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      select: { patientId: true },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    if (appointment.patientId !== user.id) {
      throw new ForbiddenException('This is not your appointment');
    }
    return this.appointments.reschedule(
      id,
      { id: user.id, isStaff: false },
      body.startsAt,
      {},
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Appointment detail (staff or owning patient)' })
  async detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id },
      include: {
        doctor: { select: { id: true, firstName: true, lastName: true } },
        service: { select: { id: true, nameFr: true, nameEn: true } },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found');
    const isStaff = user.permissions.includes('APPOINTMENTS_MANAGE');
    const isOwner =
      user.type === 'PATIENT' && appointment.patientId === user.id;
    if (!isStaff && !isOwner) {
      throw new ForbiddenException('Not allowed to view this appointment');
    }
    return appointment;
  }
}