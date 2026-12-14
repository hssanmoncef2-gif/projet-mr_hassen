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
import {
  CurrentUser,
  Public,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  serviceCreateSchema,
  serviceUpdateSchema,
  type ServiceCreateDto,
  type ServiceUpdateDto,
} from './schemas.js';

@ApiTags('catalog')
@Controller('services')
export class ServicesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Public list of active services with specialty' })
  listPublic() {
    return this.prisma.service.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        specialty: {
          select: { id: true, slug: true, nameFr: true, nameEn: true },
        },
      },
    });
  }

  @Get('manage')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'All services (staff)' })
  listManage() {
    return this.prisma.service.findMany({
      orderBy: { sortOrder: 'asc' },
      include: {
        specialty: {
          select: { id: true, slug: true, nameFr: true, nameEn: true },
        },
      },
    });
  }

  @Post()
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Create service' })
  async create(
    @Body({ schema: serviceCreateSchema }) body: ServiceCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const service = await this.prisma.service.create({ data: body });
      await this.audit.log({
        actorId: user.id,
        action: 'service.created',
        entityType: 'Service',
        entityId: service.id,
        details: { slug: service.slug },
      });
      return service;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Update service (incl. autoConfirm, duration)' })
  async update(
    @Param('id') id: string,
    @Body({ schema: serviceUpdateSchema }) body: ServiceUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const service = await this.prisma.service.update({
        where: { id },
        data: body,
      });
      await this.audit.log({
        actorId: user.id,
        action: 'service.updated',
        entityType: 'Service',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return service;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete(':id')
  @RequirePermissions('SERVICES_MANAGE')
  @ApiOperation({ summary: 'Delete service (only without appointments)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const appointmentCount = await this.prisma.appointment.count({
      where: { serviceId: id },
    });
    if (appointmentCount > 0) {
      throw new ConflictException(
        'Service has appointments; deactivate it instead of deleting',
      );
    }
    try {
      await this.prisma.service.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'service.deleted',
        entityType: 'Service',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}