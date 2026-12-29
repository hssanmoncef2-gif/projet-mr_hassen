import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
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
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { AppointmentsService } from '../appointments/appointments.service.js';
import { AvailabilityService } from '../appointments/availability.service.js';
import {
  counterRescheduleSchema,
  guestRequestSchema,
  offerRescheduleSchema,
  patientRequestSchema,
  rescheduleRequestSchema,
  requestLookupSchema,
  requestUpdateSchema,
  type CounterRescheduleDto,
  type GuestRequestDto,
  type OfferRescheduleDto,
  type PatientRequestDto,
  type RequestLookupDto,
  type RequestUpdateDto,
  type RescheduleRequestDto,
} from './schemas.js';

const STRICT = { default: { limit: 10, ttl: 60_000 } } as const;

function toMidnight(dateKeyStr: string): Date {
  return new Date(`${dateKeyStr}T00:00:00.000Z`);
}

@ApiTags('requests')
@Controller('booking-requests')
export class BookingRequestsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly appointments: AppointmentsService,
    private readonly availability: AvailabilityService,
  ) {}

  /** Validate referenced entities; returns normalized data or throws. */
  private async validateRefs(serviceId: string, doctorId?: string) {
    const service = await this.prisma.service.findUnique({
      where: { id: serviceId },
      select: { id: true, isActive: true },
    });
    if (!service || !service.isActive) {
      throw new NotFoundException('Service not found');
    }
    if (doctorId) {
      const doctor = await this.prisma.doctor.findUnique({
        where: { id: doctorId },
        select: { id: true, isActive: true },
      });
      if (!doctor || !doctor.isActive) {
        throw new NotFoundException('Doctor not found');
      }
    }
  }

  private async notifyStaffOfReschedule(requestId: string, appointmentId: string, reference: string) {
    const recipients = await this.prisma.user.findMany({
      where: {
        type: 'STAFF',
        isActive: true,
        staffProfile: {
          role: { permissions: { some: { permission: 'REQUESTS_MANAGE' } } },
        },
      },
      select: { id: true },
    });
    await Promise.allSettled(recipients.map((staff) => this.notifications.notify({
      userId: staff.id,
      type: 'booking_request.new',
      appointmentId,
      data: { requestId, reference },
      email: null,
    })));
  }

  @Public()
  @Throttle(STRICT)
  @Post()
  @ApiOperation({ summary: 'Guest no-slot appointment request' })
  async createGuest(
    @Body({ schema: guestRequestSchema }) body: GuestRequestDto,
  ) {
    await this.validateRefs(body.serviceId, body.doctorId);
    try {
      const request = await this.prisma.bookingRequest.create({
        data: {
          serviceId: body.serviceId,
          doctorId: body.doctorId ?? null,
          guestFullName: body.guestFullName,
          guestEmail: body.guestEmail,
          guestPhone: body.guestPhone ?? null,
          preferredDates: body.preferredDates.map(toMidnight),
          preferredTimes: body.preferredTimes ?? [],
          message: body.message ?? null,
        },
      });
      return { id: request.id, status: request.status };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @RequireUserType('PATIENT')
  @Post('mine')
  @ApiOperation({ summary: 'Registered patient no-slot request' })
  async createMine(
    @CurrentUser() user: AuthUser,
    @Body({ schema: patientRequestSchema }) body: PatientRequestDto,
  ) {
    await this.validateRefs(body.serviceId, body.doctorId);
    try {
      const request = await this.prisma.bookingRequest.create({
        data: {
          patientId: user.id,
          serviceId: body.serviceId,
          doctorId: body.doctorId ?? null,
          preferredDates: body.preferredDates.map(toMidnight),
          preferredTimes: body.preferredTimes ?? [],
          message: body.message ?? null,
        },
      });
      return { id: request.id, status: request.status };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @RequireUserType('PATIENT')
  @Post('mine/reschedule')
  @ApiOperation({ summary: 'Patient asks staff to reschedule an existing appointment' })
  async requestReschedule(
    @CurrentUser() user: AuthUser,
    @Body({ schema: rescheduleRequestSchema }) body: RescheduleRequestDto,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: body.appointmentId },
      select: { id: true, reference: true, patientId: true, status: true, startsAt: true, doctorId: true, serviceId: true },
    });
    if (!appointment || appointment.patientId !== user.id) {
      throw new NotFoundException('Appointment not found');
    }
    if (appointment.status !== 'PENDING' && appointment.status !== 'CONFIRMED') {
      throw new ConflictException('This appointment cannot be rescheduled');
    }
    if (appointment.startsAt.getTime() <= Date.now()) {
      throw new ConflictException('This appointment has already started');
    }
    const today = new Date().toISOString().slice(0, 10);
    if (body.preferredDates.some((date) => date < today)) {
      throw new BadRequestException('Choose a future date');
    }
    try {
      const request = await this.prisma.bookingRequest.create({
        data: {
          appointmentId: appointment.id,
          patientId: user.id,
          doctorId: appointment.doctorId,
          serviceId: appointment.serviceId,
          preferredDates: body.preferredDates.map(toMidnight),
          preferredTimes: body.preferredTimes ?? [],
          message: body.message ?? null,
        },
      });
      await this.notifyStaffOfReschedule(request.id, appointment.id, appointment.reference).catch(() => undefined);
      return { id: request.id, status: request.status };
    } catch (error) {
      mapPrismaError(error);
    }
  }

  @RequireUserType('PATIENT')
  @Get('mine')
  @ApiOperation({ summary: 'Current patient requests' })
  async listMine(@CurrentUser() user: AuthUser) {
    return this.prisma.bookingRequest.findMany({
      where: { patientId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        appointment: { select: { reference: true, startsAt: true } },
        service: { select: { nameFr: true, nameEn: true } },
        doctor: { select: { firstName: true, lastName: true } },
      },
    });
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('lookup')
  @ApiOperation({
    summary: 'Guest request status lookup by email (minimal fields)',
  })
  async lookup(@Body({ schema: requestLookupSchema }) body: RequestLookupDto) {
    const requests = await this.prisma.bookingRequest.findMany({
      where: { guestEmail: body.email.toLowerCase() },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        staffNote: true,
        createdAt: true,
        service: { select: { nameFr: true, nameEn: true } },
      },
    });
    return { requests };
  }

  @RequirePermissions('REQUESTS_MANAGE')
  @Get()
  @ApiOperation({ summary: 'Staff queue of no-slot requests' })
  async listQueue(
    @Query('status') status?: string,
    @Query('serviceId') serviceId?: string,
  ) {
    return this.prisma.bookingRequest.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(serviceId ? { serviceId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: {
        appointment: { select: { reference: true, startsAt: true, status: true } },
        service: { select: { id: true, nameFr: true, nameEn: true } },
        doctor: { select: { id: true, firstName: true, lastName: true } },
        patient: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
  }

  @RequirePermissions('REQUESTS_MANAGE')
  @Post(':id/offer-reschedule')
  @ApiOperation({ summary: 'Staff offers a new time to the patient' })
  async offerReschedule(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: offerRescheduleSchema }) body: OfferRescheduleDto,
  ) {
    const request = await this.prisma.bookingRequest.findUnique({ where: { id } });
    if (!request || !request.appointmentId) {
      throw new NotFoundException('Reschedule request not found');
    }
    if (request.status !== 'OPEN' && request.status !== 'OFFERED') {
      throw new ConflictException('This request is already closed');
    }
    const appointment = await this.prisma.appointment.findUnique({
      where: { id: request.appointmentId }, select: { patientId: true, status: true, doctorId: true, serviceId: true },
    });
    if (!appointment || appointment.patientId !== request.patientId || !['PENDING', 'CONFIRMED'].includes(appointment.status)) {
      throw new ConflictException('Appointment no longer belongs to this patient');
    }
    const slot = await this.availability.validateSlot(appointment.doctorId, appointment.serviceId, body.startsAt);
    if (!slot.ok) throw new ConflictException(`Target slot not available: ${slot.reason}`);
    const updated = await this.prisma.bookingRequest.update({
      where: { id },
      data: {
        status: 'OFFERED', proposedStartsAt: body.startsAt,
        staffNote: body.staffNote ?? null, handledByStaffId: user.id,
      },
    });
    await this.notifications.notify({
      userId: request.patientId, type: 'booking_request.update', appointmentId: request.appointmentId,
      data: { requestId: id, status: 'OFFERED', proposedStartsAt: body.startsAt.toISOString() },
      email: {
        subject: 'Carevia — Nouvelle proposition de rendez-vous',
        text: `Un nouveau créneau vous est proposé : ${body.startsAt.toISOString()}. Connectez-vous à Carevia pour accepter, refuser ou proposer un autre horaire.`,
      },
    });
    return updated;
  }

  @RequireUserType('PATIENT')
  @Post('mine/:id/accept-reschedule')
  @ApiOperation({ summary: 'Patient accepts the proposed time' })
  async acceptReschedule(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const request = await this.prisma.bookingRequest.findUnique({ where: { id } });
    if (!request || request.patientId !== user.id || !request.appointmentId) {
      throw new NotFoundException('Reschedule request not found');
    }
    if (request.status !== 'OFFERED' || !request.proposedStartsAt) {
      throw new ConflictException('No active proposal to accept');
    }
    const appointment = await this.appointments.reschedule(
      request.appointmentId,
      { id: user.id, isStaff: false, allowAfterDeadline: true },
      request.proposedStartsAt,
    );
    await this.prisma.bookingRequest.update({
      where: { id }, data: { status: 'FULFILLED' },
    });
    return { requestId: id, appointment };
  }

  @RequireUserType('PATIENT')
  @Post('mine/:id/decline-reschedule')
  @ApiOperation({ summary: 'Patient refuses the proposed time' })
  async declineReschedule(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const changed = await this.prisma.bookingRequest.updateMany({
      where: { id, patientId: user.id, appointmentId: { not: null }, status: 'OFFERED' },
      data: { status: 'CLOSED', proposedStartsAt: null },
    });
    if (!changed.count) throw new ConflictException('No active proposal to decline');
    return { id, status: 'CLOSED' };
  }

  @RequireUserType('PATIENT')
  @Post('mine/:id/counter-reschedule')
  @ApiOperation({ summary: 'Patient suggests a different time' })
  async counterReschedule(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: counterRescheduleSchema }) body: CounterRescheduleDto,
  ) {
    const today = new Date().toISOString().slice(0, 10);
    if (body.preferredDates.some((date) => date < today)) {
      throw new BadRequestException('Choose a future date');
    }
    const changed = await this.prisma.bookingRequest.updateMany({
      where: { id, patientId: user.id, appointmentId: { not: null }, status: 'OFFERED' },
      data: {
        status: 'OPEN', proposedStartsAt: null, staffNote: null,
        preferredDates: body.preferredDates.map(toMidnight),
        preferredTimes: body.preferredTimes ?? [], message: body.message ?? null,
      },
    });
    if (!changed.count) throw new ConflictException('No active proposal to change');
    const request = await this.prisma.bookingRequest.findUnique({
      where: { id },
      select: {
        appointmentId: true,
        appointment: { select: { reference: true } },
      },
    });
    if (request?.appointmentId && request.appointment) {
      await this.notifyStaffOfReschedule(id, request.appointmentId, request.appointment.reference).catch(() => undefined);
    }
    return { id, status: 'OPEN' };
  }

  @RequirePermissions('REQUESTS_MANAGE')
  @Patch(':id')
  @ApiOperation({
    summary: 'Offer alternatives (OFFERED + note) / close / fulfill a request',
  })
  async update(
    @Param('id') id: string,
    @Body({ schema: requestUpdateSchema }) body: RequestUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const existing = await this.prisma.bookingRequest.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Request not found');
    if (existing.appointmentId && (body.status === 'FULFILLED' || body.status === 'OFFERED')) {
      throw new BadRequestException('Use the reschedule proposal workflow');
    }

    const updated = await this.prisma.bookingRequest.update({
      where: { id },
      data: {
        ...(body.status ? { status: body.status } : {}),
        ...(body.staffNote !== undefined ? { staffNote: body.staffNote } : {}),
        ...(body.status ? { handledByStaffId: user.id } : {}),
      },
    });

    await this.notifications.notify({
      userId: existing.patientId,
      guestEmail: existing.guestEmail,
      type: 'booking_request.update',
      data: { requestId: id, status: updated.status },
      email: body.staffNote
        ? {
            subject:
              'Carevia — Your appointment request / Votre demande de rendez-vous',
            text: `Your request was updated (status: ${updated.status}).\n\n${body.staffNote}\n`,
          }
        : null,
    });

    return updated;
  }
}
