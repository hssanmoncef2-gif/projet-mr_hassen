import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, createHash } from 'node:crypto';
import { hash, verify } from 'argon2';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
import { TokensService } from './tokens.service.js';
import type {
  PatientRegisterDto,
  UpdateProfileDto,
} from './schemas.js';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * Real dummy hash computed once at startup: verifying against it makes
 * login attempts for unknown emails take the same time as known ones
 * (no account enumeration via timing).
 */
const DUMMY_HASH = await hash('carevia-timing-equalization-dummy');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
  ) {}

  // ------------------------------------------------------------- registration

  async registerPatient(dto: PatientRegisterDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }
    const passwordHash = await hash(dto.password);
    return this.prisma.user.create({
      data: {
        type: 'PATIENT',
        email,
        passwordHash,
        firstName: dto.firstName,
        lastName: dto.lastName,
        phone: dto.phone ?? null,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
      },
    });
  }

  // -------------------------------------------------------------------- login

  async loginPatient(email: string, password: string) {
    const user = await this.findWithStaff(email);
    const ok = await this.checkPassword(user?.passwordHash, password);
    if (!user || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.type !== 'PATIENT') {
      throw new ForbiddenException('Please use the staff login');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account disabled');
    }
    return user;
  }

  async loginStaff(email: string, password: string) {
    const user = await this.findWithStaff(email);
    const ok = await this.checkPassword(user?.passwordHash, password);
    if (!user || !ok) {
      throw new UnauthorizedException('Invalid email or password');
    }
    if (user.type !== 'STAFF') {
      throw new ForbiddenException('Please use the patient login');
    }
    if (!user.isActive) {
      throw new ForbiddenException('Account disabled');
    }
    return user;
  }

  // --------------------------------------------------------- password reset

  /**
   * Always resolves without revealing whether the email exists (spec §6:
   * safe password-reset tokens, no account enumeration).
   */
  async forgotPassword(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) return;

    const raw = randomBytes(32).toString('base64url');
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const appUrl = this.config.get<string>('APP_URL') ?? 'http://localhost:3000';
    const link = `${appUrl}/reset-password?token=${raw}`;
    await this.mail.send({
      to: user.email,
      subject: 'Carevia — Password reset / Réinitialisation du mot de passe',
      text:
        `Reset your Carevia password (valid 1 hour):\n${link}\n\n` +
        `If you did not request this, ignore this email.\n`,
    });
  }

  async resetPassword(token: string, password: string): Promise<void> {
    const stored = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
    });
    if (!stored || stored.usedAt || stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Invalid or expired reset token');
    }

    const passwordHash = await hash(password);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: stored.id },
        data: { usedAt: new Date() },
      }),
    ]);
    // Invalidate all existing sessions after a password change.
    await this.tokens.revokeAll(stored.userId);
  }

  // ------------------------------------------------------------------- profile

  async getProfile(userId: string) {
    const user = await this.findWithStaffById(userId);
    if (!user) throw new UnauthorizedException('Account unavailable');
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data: Record<string, unknown> = {};
    if (dto.firstName !== undefined) data.firstName = dto.firstName;
    if (dto.lastName !== undefined) data.lastName = dto.lastName;
    if (dto.phone !== undefined) data.phone = dto.phone;
    if (dto.language !== undefined) data.language = dto.language;
    if (dto.additionalInfoEnabled !== undefined)
      data.additionalInfoEnabled = dto.additionalInfoEnabled;
    if (dto.address !== undefined) data.address = dto.address;
    if (dto.emergencyContact !== undefined)
      data.emergencyContact = dto.emergencyContact;

    if (Object.keys(data).length === 0) return this.getProfile(userId);
    await this.prisma.user.update({ where: { id: userId }, data });
    return this.getProfile(userId);
  }

  // ------------------------------------------------------------------ helpers

  private async findWithStaff(email: string) {
    return this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: {
        staffProfile: {
          include: { role: { include: { permissions: true } } },
        },
      },
    });
  }

  private async findWithStaffById(userId: string) {
    return this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        staffProfile: {
          include: { role: { include: { permissions: true } } },
        },
      },
    });
  }

  private async checkPassword(
    passwordHash: string | null | undefined,
    password: string,
  ): Promise<boolean> {
    if (!passwordHash) {
      // Equalize timing for unknown accounts.
      await verify(DUMMY_HASH, password).catch(() => false);
      return false;
    }
    return verify(passwordHash, password);
  }
}