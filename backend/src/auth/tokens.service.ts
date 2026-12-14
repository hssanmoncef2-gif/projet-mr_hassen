import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service.js';

export const REFRESH_COOKIE = 'carevia_refresh';
/** Cookie is scoped to auth endpoints only. */
export const REFRESH_COOKIE_PATH = '/api/auth';

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class TokensService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async issueAccessToken(user: {
    id: string;
    type: string;
  }): Promise<string> {
    return this.jwt.signAsync({ sub: user.id, type: user.type });
  }

  /** Creates a fresh opaque refresh token (stored hashed) + sets the cookie. */
  async issueRefreshToken(userId: string, res: Response): Promise<void> {
    const raw = randomBytes(32).toString('base64url');
    const ttlSeconds = Number(
      this.config.get('JWT_REFRESH_TTL_SECONDS') ?? 1_209_600,
    );
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: sha256(raw),
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
      },
    });
    this.setRefreshCookie(res, raw, ttlSeconds);
  }

  /**
   * Rotates a refresh token: the presented token is revoked and a new one is
   * issued. Reuse of an already-revoked token revokes the whole family
   * (theft detection).
   */
  async rotate(
    rawToken: string | undefined,
    res: Response,
  ): Promise<{ userId: string }> {
    if (!rawToken) throw new UnauthorizedException('Missing refresh token');
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: sha256(rawToken) },
    });
    if (!stored) throw new UnauthorizedException('Invalid refresh token');

    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reused');
    }
    if (stored.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Refresh token expired');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    await this.issueRefreshToken(stored.userId, res);
    return { userId: stored.userId };
  }

  async revokeAll(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, { path: REFRESH_COOKIE_PATH });
  }

  private setRefreshCookie(
    res: Response,
    raw: string,
    ttlSeconds: number,
  ): void {
    res.cookie(REFRESH_COOKIE, raw, {
      httpOnly: true,
      secure: this.config.get('NODE_ENV') === 'production',
      sameSite: 'lax',
      path: REFRESH_COOKIE_PATH,
      maxAge: ttlSeconds * 1000,
    });
  }
}