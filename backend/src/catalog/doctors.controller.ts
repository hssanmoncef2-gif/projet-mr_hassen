import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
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
  doctorCreateSchema,
  doctorUpdateSchema,
  type DoctorCreateDto,
  type DoctorUpdateDto,
} from './schemas.js';

const PUBLIC_DOCTOR_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  photoUrl: true,
  bioFr: true,
  bioEn: true,
  sortOrder: true,
  specialties: {
    select: { id: true, slug: true, nameFr: true, nameEn: true },
  },
} as const;

@ApiTags('catalog')
@Controller('doctors')
export class DoctorsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public list of active doctors' })
  listPublic() {
    return this.prisma.doctor.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: PUBLIC_DOCTOR_SELECT,
    });
  }

  @Get('manage')
  @RequirePermissions('DOCTORS_MANAGE')
  @ApiOperation({ summary: 'All doctors (staff)' })
  listManage() {
    return this.prisma.doctor.findMany({
      orderBy: { sortOrder: 'asc' },
      select: {
        ...PUBLIC_DOCTOR_SELECT,
        email: true,
        phone: true,
        isActive: true,
        userId: true,
      },
    });
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Public doctor detail' })
  async detail(@Param('id') id: string) {
    const doctor = await this.prisma.doctor.findFirst({
      where: { id, isActive: true },
      select: PUBLIC_DOCTOR_SELECT,
    });
    if (!doctor) throw new NotFoundException('Doctor not found');
    return doctor;
  }

  @Post()
  @RequirePermissions('DOCTORS_MANAGE')
  @ApiOperation({ summary: 'Create doctor' })
  async create(
    @Body({ schema: doctorCreateSchema }) body: DoctorCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const { specialtyIds, ...rest } = body;
    try {
      const doctor = await this.prisma.doctor.create({
        data: {
          ...rest,
          specialties: specialtyIds
            ? { connect: specialtyIds.map((sid) => ({ id: sid })) }
            : undefined,
        },
        select: PUBLIC_DOCTOR_SELECT,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'doctor.created',
        entityType: 'Doctor',
        entityId: doctor.id,
        details: { name: `${doctor.firstName} ${doctor.lastName}` },
      });
      return doctor;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @RequirePermissions('DOCTORS_MANAGE')
  @ApiOperation({ summary: 'Update doctor (incl. specialties, active flag)' })
  async update(
    @Param('id') id: string,
    @Body({ schema: doctorUpdateSchema }) body: DoctorUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const { specialtyIds, ...rest } = body;
    try {
      const doctor = await this.prisma.doctor.update({
        where: { id },
        data: {
          ...rest,
          ...(specialtyIds
            ? { specialties: { set: specialtyIds.map((sid) => ({ id: sid })) } }
            : {}),
        },
        select: PUBLIC_DOCTOR_SELECT,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'doctor.updated',
        entityType: 'Doctor',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return doctor;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete(':id')
  @RequirePermissions('DOCTORS_MANAGE')
  @ApiOperation({ summary: 'Delete doctor (only without appointments/login)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const [appointmentCount, staffProfile] = await this.prisma.$transaction([
      this.prisma.appointment.count({ where: { doctorId: id } }),
      this.prisma.staffProfile.findUnique({ where: { doctorId: id } }),
    ]);
    if (appointmentCount > 0) {
      throw new ConflictException(
        'Doctor has appointments; deactivate instead of deleting',
      );
    }
    if (staffProfile) {
      throw new ConflictException(
        'Doctor has a staff login; unlink it before deleting',
      );
    }
    try {
      await this.prisma.doctor.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'doctor.deleted',
        entityType: 'Doctor',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}