import {
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { hash } from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  patientCreateSchema,
  patientUpdateSchema,
  type PatientCreateDto,
  type PatientUpdateDto,
} from './schemas.js';

@ApiTags('people')
@Controller('patients')
@RequirePermissions('PATIENTS_MANAGE')
export class PatientsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private static readonly SAFE_SELECT = {
    id: true,
    type: true,
    email: true,
    firstName: true,
    lastName: true,
    phone: true,
    dateOfBirth: true,
    language: true,
    isActive: true,
    additionalInfoEnabled: true,
    address: true,
    emergencyContact: true,
    createdAt: true,
  } as const;

  @Get()
  @ApiOperation({ summary: 'Search patients (q: name, email, phone)' })
  async list(
    @Query('q') q?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '50',
  ) {
    const where = q
      ? {
          type: 'PATIENT' as const,
          OR: [
            { firstName: { contains: q, mode: 'insensitive' as const } },
            { lastName: { contains: q, mode: 'insensitive' as const } },
            { email: { contains: q, mode: 'insensitive' as const } },
            { phone: { contains: q, mode: 'insensitive' as const } },
          ],
        }
      : { type: 'PATIENT' as const };

    const take = Math.min(Math.max(Number(pageSize) || 50, 1), 200);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: PatientsController.SAFE_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page: Number(page) || 1, pageSize: take };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Patient detail with recent appointments' })
  async detail(@Param('id') id: string) {
    const patient = await this.prisma.user.findFirst({
      where: { id, type: 'PATIENT' },
      select: {
        ...PatientsController.SAFE_SELECT,
        patientNotes: true,
        appointments: {
          orderBy: { startsAt: 'desc' },
          take: 10,
          select: {
            id: true,
            reference: true,
            startsAt: true,
            status: true,
            doctor: { select: { id: true, firstName: true, lastName: true } },
            service: { select: { id: true, nameFr: true, nameEn: true } },
          },
        },
      },
    });
    if (!patient) {
      throw new NotFoundException('Patient not found');
    }
    return patient;
  }

  @Post()
  @ApiOperation({ summary: 'Create a patient account (staff)' })
  async create(
    @Body({ schema: patientCreateSchema }) body: PatientCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const email = body.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }
    try {
      const passwordHash = await hash(body.password);
      const patient = await this.prisma.user.create({
        data: {
          type: 'PATIENT',
          email,
          passwordHash,
          firstName: body.firstName,
          lastName: body.lastName,
          phone: body.phone ?? null,
          dateOfBirth: body.dateOfBirth
            ? new Date(`${body.dateOfBirth}T00:00:00.000Z`)
            : null,
        },
        select: PatientsController.SAFE_SELECT,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'patient.created',
        entityType: 'User',
        entityId: patient.id,
        details: { email },
      });
      return patient;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Edit patient contact details / status' })
  async update(
    @Param('id') id: string,
    @Body({ schema: patientUpdateSchema }) body: PatientUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const data: Record<string, unknown> = { ...body };
    if (body.dateOfBirth !== undefined) {
      data.dateOfBirth = body.dateOfBirth
        ? new Date(`${body.dateOfBirth}T00:00:00.000Z`)
        : null;
    }
    try {
      const result = await this.prisma.user.updateMany({
        where: { id, type: 'PATIENT' },
        data,
      });
      if (result.count === 0) {
        throw new NotFoundException('Patient not found');
      }
      await this.audit.log({
        actorId: user.id,
        action: 'patient.updated',
        entityType: 'User',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}