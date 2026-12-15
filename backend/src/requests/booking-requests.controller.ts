import {
  Body,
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
import {
  guestRequestSchema,
  patientRequestSchema,
  requestLookupSchema,
  requestUpdateSchema,
  type GuestRequestDto,
  type PatientRequestDto,
  type RequestLookupDto,
  type RequestUpdateDto,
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
  @Get('mine')
  @ApiOperation({ summary: 'Current patient requests' })
  async listMine(@CurrentUser() user: AuthUser) {
    return this.prisma.bookingRequest.findMany({
      where: { patientId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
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
        service: { select: { id: true, nameFr: true, nameEn: true } },
        doctor: { select: { id: true, firstName: true, lastName: true } },
        patient: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    });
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