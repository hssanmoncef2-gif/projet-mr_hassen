import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConflictException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { Public, RequirePermissions } from '../common/decorators/auth.decorators.js';
import type { AuthUser } from '../common/decorators/auth.decorators.js';
import { CurrentUser } from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  specialtyCreateSchema,
  specialtyUpdateSchema,
  type SpecialtyCreateDto,
  type SpecialtyUpdateDto,
} from './schemas.js';

@ApiTags('catalog')
@Controller('specialties')
export class SpecialtiesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public list of active specialties' })
  listPublic() {
    return this.prisma.specialty.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Get('manage')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'All specialties (staff)' })
  listManage() {
    return this.prisma.specialty.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  @Post()
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Create specialty' })
  async create(
    @Body({ schema: specialtyCreateSchema }) body: SpecialtyCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const specialty = await this.prisma.specialty.create({ data: body });
      await this.audit.log({
        actorId: user.id,
        action: 'specialty.created',
        entityType: 'Specialty',
        entityId: specialty.id,
        details: { slug: specialty.slug },
      });
      return specialty;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Update specialty' })
  async update(
    @Param('id') id: string,
    @Body({ schema: specialtyUpdateSchema }) body: SpecialtyUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const specialty = await this.prisma.specialty.update({
        where: { id },
        data: body,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'specialty.updated',
        entityType: 'Specialty',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return specialty;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete(':id')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Delete specialty (only without services)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const serviceCount = await this.prisma.service.count({
      where: { specialtyId: id },
    });
    if (serviceCount > 0) {
      throw new ConflictException(
        'Specialty has services; deactivate it instead of deleting',
      );
    }
    try {
      await this.prisma.specialty.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'specialty.deleted',
        entityType: 'Specialty',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}