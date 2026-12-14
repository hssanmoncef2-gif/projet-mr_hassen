import { describe, expect, it, vi } from 'vitest';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hash } from 'argon2';
import { TokensService } from './tokens.service.js';
import { AuthService } from './auth.service.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// ------------------------------------------------------------------ helpers

function mockResponse() {
  const cookies: Array<[string, string]> = [];
  return {
    cookies,
    cookie: vi.fn((name: string, value: string) => cookies.push([name, value])),
    clearCookie: vi.fn(),
  };
}

function makeTokens(prismaOverrides: Record<string, unknown> = {}) {
  const prisma = {
    refreshToken: {
      create: vi.fn().mockResolvedValue({ id: 'rt1' }),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      ...prismaOverrides,
    },
  };
  const config = {
    get: vi.fn((key: string) =>
      key === 'JWT_REFRESH_TTL_SECONDS' ? '1209600' : undefined,
    ),
  };
  const jwt = { signAsync: vi.fn().mockResolvedValue('signed.token') };
  const service = new TokensService(
    jwt as unknown as JwtService,
    config as unknown as ConfigService,
    prisma as unknown as PrismaService,
  );
  return { service, prisma, res: mockResponse() };
}

// ------------------------------------------------------------------- tokens

describe('TokensService.rotate', () => {
  it('revokes the presented token and issues a new one', async () => {
    const stored = {
      id: 'rt1',
      userId: 'u1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    };
    const { service, prisma, res } = makeTokens({
      findUnique: vi.fn().mockResolvedValue(stored),
    });

    const result = await service.rotate('raw-token', res as never);

    expect(result.userId).toBe('u1');
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'rt1' },
        data: { revokedAt: expect.any(Date) },
      }),
    );
    expect(prisma.refreshToken.create).toHaveBeenCalled();
    expect(res.cookie).toHaveBeenCalled();
  });

  it('rejects a missing token', async () => {
    const { service, res } = makeTokens();
    await expect(service.rotate(undefined, res as never)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('revokes the whole family on reuse of a revoked token', async () => {
    const stored = {
      id: 'rt1',
      userId: 'u1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    };
    const { service, prisma, res } = makeTokens({
      findUnique: vi.fn().mockResolvedValue(stored),
    });

    await expect(service.rotate('raw', res as never)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u1', revokedAt: null },
      }),
    );
  });

  it('rejects an expired token', async () => {
    const stored = {
      id: 'rt1',
      userId: 'u1',
      revokedAt: null,
      expiresAt: new Date(Date.now() - 1000),
    };
    const { service, prisma, res } = makeTokens({
      findUnique: vi.fn().mockResolvedValue(stored),
    });

    await expect(service.rotate('raw', res as never)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });
});

// -------------------------------------------------------------------- auth

function makeAuth(
  userOverrides: Record<string, unknown> | null = {},
  resetTokenOverrides: Record<string, unknown> = {},
) {
  const user = userOverrides
    ? {
        id: 'u1',
        email: 'patient@test.local',
        type: 'PATIENT',
        passwordHash: null,
        isActive: true,
        staffProfile: null,
        ...userOverrides,
      }
    : null;
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(user),
      create: vi.fn().mockResolvedValue({ id: 'new' }),
      update: vi.fn().mockResolvedValue({}),
    },
    passwordResetToken: {
      create: vi.fn().mockResolvedValue({}),
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
      ...resetTokenOverrides,
    },
    $transaction: vi.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  const tokens = { revokeAll: vi.fn().mockResolvedValue(undefined) };
  const mail = { send: vi.fn().mockResolvedValue(undefined) };
  const config = { get: vi.fn().mockReturnValue('http://localhost:3000') };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    tokens as never,
    mail as never,
    config as never,
  );
  return { service, prisma, tokens, mail };
}

describe('AuthService', () => {
  const PASSWORD = 'UnitTestPass123!';

  it('logs in a patient with the correct password', async () => {
    const passwordHash = await hash(PASSWORD);
    const { service } = makeAuth({ passwordHash });

    const user = await service.loginPatient(
      'patient@test.local',
      PASSWORD,
    );
    expect(user.id).toBe('u1');
  });

  it('rejects a wrong password', async () => {
    const passwordHash = await hash(PASSWORD);
    const { service } = makeAuth({ passwordHash });

    await expect(
      service.loginPatient('patient@test.local', 'WrongPass12345!'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects staff credentials on the patient login', async () => {
    const passwordHash = await hash(PASSWORD);
    const { service } = makeAuth({
      passwordHash,
      type: 'STAFF',
      staffProfile: { role: { permissions: [] } },
    });

    await expect(
      service.loginPatient('patient@test.local', PASSWORD),
    ).rejects.toThrow();
  });

  it('sends no email for an unknown address but still resolves', async () => {
    const { service, mail, prisma } = makeAuth(null);

    await service.forgotPassword('unknown@test.local');

    expect(mail.send).not.toHaveBeenCalled();
    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('creates a reset token and sends email for a known address', async () => {
    const { service, mail, prisma } = makeAuth({});

    await service.forgotPassword('patient@test.local');

    expect(prisma.passwordResetToken.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'u1',
          expiresAt: expect.any(Date),
        }),
      }),
    );
    expect(mail.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'patient@test.local' }),
    );
  });

  it('rejects an expired reset token', async () => {
    const { service } = makeAuth({}, {
      findUnique: vi.fn().mockResolvedValue({
        id: 'prt1',
        userId: 'u1',
        usedAt: null,
        expiresAt: new Date(Date.now() - 1000),
      }),
    });

    await expect(
      service.resetPassword('some-token-value', PASSWORD),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects an already-used reset token', async () => {
    const { service } = makeAuth({}, {
      findUnique: vi.fn().mockResolvedValue({
        id: 'prt1',
        userId: 'u1',
        usedAt: new Date(),
        expiresAt: new Date(Date.now() + 60_000),
      }),
    });

    await expect(
      service.resetPassword('some-token-value', PASSWORD),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('resets the password and revokes sessions for a valid token', async () => {
    const { service, prisma, tokens } = makeAuth({}, {
      findUnique: vi.fn().mockResolvedValue({
        id: 'prt1',
        userId: 'u1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      }),
    });

    await service.resetPassword('valid-token-value', PASSWORD);

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'u1' } }),
    );
    expect(tokens.revokeAll).toHaveBeenCalledWith('u1');
  });
});