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
import { hash } from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import {
  CurrentUser,
  RequirePermissions,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { mapPrismaError } from '../common/prisma-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { TokensService } from '../auth/tokens.service.js';
import {
  roleCreateSchema,
  roleUpdateSchema,
  staffCreateSchema,
  staffUpdateSchema,
  type RoleCreateDto,
  type RoleUpdateDto,
  type StaffCreateDto,
  type StaffUpdateDto,
} from './schemas.js';

const STAFF_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  isActive: true,
  language: true,
  createdAt: true,
  staffProfile: {
    select: {
      doctorId: true,
      role: { select: { id: true, name: true } },
      doctor: { select: { id: true, firstName: true, lastName: true } },
    },
  },
} as const;

@ApiTags('people')
@Controller('staff')
export class StaffController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly tokens: TokensService,
  ) {}

  @Get()
  @RequirePermissions('STAFF_MANAGE')
  @ApiOperation({ summary: 'List staff accounts' })
  list() {
    return this.prisma.user.findMany({
      where: { type: 'STAFF' },
      select: STAFF_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post()
  @RequirePermissions('STAFF_MANAGE')
  @ApiOperation({ summary: 'Create staff account (admin-created only)' })
  async create(
    @Body({ schema: staffCreateSchema }) body: StaffCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const email = body.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }
    const role = await this.prisma.staffRole.findUnique({
      where: { id: body.roleId },
      select: { id: true },
    });
    if (!role) throw new NotFoundException('Role not found');
    if (body.doctorId) {
      const doctor = await this.prisma.doctor.findUnique({
        where: { id: body.doctorId },
        select: { id: true, userId: true },
      });
      if (!doctor) throw new NotFoundException('Doctor not found');
      if (doctor.userId) {
        throw new ConflictException('Doctor already has a staff login');
      }
    }

    const passwordHash = await hash(body.password);
    try {
      const staff = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            type: 'STAFF',
            email,
            passwordHash,
            firstName: body.firstName,
            lastName: body.lastName,
            phone: body.phone ?? null,
          },
          select: { id: true },
        });
        await tx.staffProfile.create({
          data: {
            userId: created.id,
            roleId: body.roleId,
            doctorId: body.doctorId ?? null,
          },
        });
        if (body.doctorId) {
          await tx.doctor.update({
            where: { id: body.doctorId },
            data: { userId: created.id },
          });
        }
        return created.id;
      });
      await this.audit.log({
        actorId: user.id,
        action: 'staff.created',
        entityType: 'User',
        entityId: staff,
        details: { email, roleId: body.roleId },
      });
      return { id: staff, email };
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @RequirePermissions('STAFF_MANAGE')
  @ApiOperation({
    summary: 'Update staff account (role, status, password reset, doctor link)',
  })
  async update(
    @Param('id') id: string,
    @Body({ schema: staffUpdateSchema }) body: StaffUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const target = await this.prisma.user.findFirst({
      where: { id, type: 'STAFF' },
      include: { staffProfile: { select: { id: true, doctorId: true } } },
    });
    if (!target) throw new NotFoundException('Staff account not found');
    if (id === user.id && body.isActive === false) {
      throw new ConflictException('You cannot deactivate your own account');
    }

    const userUpdate: Record<string, unknown> = {};
    if (body.firstName !== undefined) userUpdate.firstName = body.firstName;
    if (body.lastName !== undefined) userUpdate.lastName = body.lastName;
    if (body.phone !== undefined) userUpdate.phone = body.phone;
    if (body.isActive !== undefined) userUpdate.isActive = body.isActive;
    if (body.resetPassword) {
      userUpdate.passwordHash = await hash(body.resetPassword);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        if (Object.keys(userUpdate).length > 0) {
          await tx.user.update({ where: { id }, data: userUpdate });
        }
        if (body.roleId && target.staffProfile) {
          await tx.staffProfile.update({
            where: { id: target.staffProfile.id },
            data: { roleId: body.roleId },
          });
        }
        if (body.doctorId !== undefined && target.staffProfile) {
          // unlink previous doctor link if any
          if (target.staffProfile.doctorId) {
            await tx.doctor.updateMany({
              where: { userId: id },
              data: { userId: null },
            });
          }
          if (body.doctorId) {
            const doctor = await tx.doctor.findUnique({
              where: { id: body.doctorId },
              select: { id: true, userId: true },
            });
            if (!doctor) throw new NotFoundException('Doctor not found');
            if (doctor.userId && doctor.userId !== id) {
              throw new ConflictException('Doctor already has a staff login');
            }
            await tx.doctor.update({
              where: { id: body.doctorId },
              data: { userId: id },
            });
          }
          await tx.staffProfile.update({
            where: { id: target.staffProfile.id },
            data: { doctorId: body.doctorId },
          });
        }
      });

      if (body.resetPassword || body.isActive === false) {
        await this.tokens.revokeAll(id);
      }
      await this.audit.log({
        actorId: user.id,
        action: 'staff.updated',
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

@ApiTags('people')
@Controller('roles')
export class RolesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @RequirePermissions('STAFF_MANAGE', 'ROLES_MANAGE')
  @ApiOperation({ summary: 'List staff roles with permissions' })
  list() {
    return this.prisma.staffRole.findMany({
      include: { permissions: { select: { permission: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post()
  @RequirePermissions('ROLES_MANAGE')
  @ApiOperation({ summary: 'Create a custom staff role' })
  async create(
    @Body({ schema: roleCreateSchema }) body: RoleCreateDto,
    @CurrentUser() user: AuthUser,
  ) {
    try {
      const role = await this.prisma.staffRole.create({
        data: {
          name: body.name,
          description: body.description ?? null,
          permissions: {
            create: (body.permissions ?? []).map((permission) => ({
              permission,
            })),
          },
        },
        include: { permissions: { select: { permission: true } } },
      });
      await this.audit.log({
        actorId: user.id,
        action: 'role.created',
        entityType: 'StaffRole',
        entityId: role.id,
        details: { name: role.name },
      });
      return role;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Patch(':id')
  @RequirePermissions('ROLES_MANAGE')
  @ApiOperation({ summary: 'Update custom role (system roles are immutable)' })
  async update(
    @Param('id') id: string,
    @Body({ schema: roleUpdateSchema }) body: RoleUpdateDto,
    @CurrentUser() user: AuthUser,
  ) {
    const role = await this.prisma.staffRole.findUnique({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystem) {
      throw new ConflictException('System roles cannot be modified');
    }
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        if (body.permissions) {
          await tx.staffRolePermission.deleteMany({ where: { roleId: id } });
          await tx.staffRolePermission.createMany({
            data: body.permissions.map((permission) => ({ roleId: id, permission })),
          });
        }
        return tx.staffRole.update({
          where: { id },
          data: {
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.description !== undefined
              ? { description: body.description }
              : {}),
          },
          include: { permissions: { select: { permission: true } } },
        });
      });
      await this.audit.log({
        actorId: user.id,
        action: 'role.updated',
        entityType: 'StaffRole',
        entityId: id,
        details: { fields: Object.keys(body) },
      });
      return updated;
    } catch (e) {
      mapPrismaError(e);
    }
  }

  @Delete(':id')
  @RequirePermissions('ROLES_MANAGE')
  @ApiOperation({ summary: 'Delete custom role (unused only)' })
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const role = await this.prisma.staffRole.findUnique({
      where: { id },
      include: { _count: { select: { staffProfiles: true } } },
    });
    if (!role) throw new NotFoundException('Role not found');
    if (role.isSystem) {
      throw new ConflictException('System roles cannot be deleted');
    }
    if (role._count.staffProfiles > 0) {
      throw new ConflictException('Role is assigned to staff accounts');
    }
    try {
      await this.prisma.staffRole.delete({ where: { id } });
      await this.audit.log({
        actorId: user.id,
        action: 'role.deleted',
        entityType: 'StaffRole',
        entityId: id,
      });
      return { ok: true };
    } catch (e) {
      mapPrismaError(e);
    }
  }
}