import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { toPublicUser } from '../common/auth-user.js';
import {
  CurrentUser,
  Public,
  type AuthUser,
} from '../common/decorators/auth.decorators.js';
import { AuthService } from './auth.service.js';
import { TokensService, REFRESH_COOKIE } from './tokens.service.js';
import {
  forgotPasswordSchema,
  loginSchema,
  patientRegisterSchema,
  resetPasswordSchema,
  updateProfileSchema,
  type ForgotPasswordDto,
  type LoginDto,
  type PatientRegisterDto,
  type ResetPasswordDto,
  type UpdateProfileDto,
} from './schemas.js';

/** Strict limits on credential endpoints (spec §6: rate limiting). */
const STRICT = { default: { limit: 5, ttl: 60_000 } } as const;

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokensService,
    private readonly config: ConfigService,
  ) {}

  // ------------------------------------------------------------- patient auth

  @Public()
  @Throttle(STRICT)
  @Post('patient/register')
  async registerPatient(
    @Body({ schema: patientRegisterSchema }) body: PatientRegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.registerPatient(body);
    const accessToken = await this.tokens.issueAccessToken(user);
    await this.tokens.issueRefreshToken(user.id, res);
    return { user: toPublicUser(user), accessToken };
  }

  @Public()
  @Throttle(STRICT)
  @Post('patient/login')
  @HttpCode(200)
  async loginPatient(
    @Body({ schema: loginSchema }) body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.loginPatient(body.email, body.password);
    const accessToken = await this.tokens.issueAccessToken(user);
    await this.tokens.issueRefreshToken(user.id, res);
    return { user: toPublicUser(user), accessToken };
  }

  // -------------------------------------------------------------- staff auth

  @Public()
  @Throttle(STRICT)
  @Post('staff/login')
  @HttpCode(200)
  async loginStaff(
    @Body({ schema: loginSchema }) body: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const user = await this.auth.loginStaff(body.email, body.password);
    const accessToken = await this.tokens.issueAccessToken(user);
    await this.tokens.issueRefreshToken(user.id, res);
    return { user: toPublicUser(user), accessToken };
  }

  // ------------------------------------------------------------------ session

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const raw = readCookie(req, REFRESH_COOKIE);
    const { userId } = await this.tokens.rotate(raw, res);
    const user = await this.auth.getProfile(userId);
    const accessToken = await this.tokens.issueAccessToken(user);
    return { user: toPublicUser(user), accessToken };
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.tokens.revokeAll(user.id);
    this.tokens.clearRefreshCookie(res);
    return { ok: true };
  }

  // --------------------------------------------------------- password reset

  @Public()
  @Throttle(STRICT)
  @Post('forgot-password')
  @HttpCode(202)
  async forgotPassword(@Body({ schema: forgotPasswordSchema }) body: ForgotPasswordDto) {
    await this.auth.forgotPassword(body.email);
    // Same response whether or not the account exists (no enumeration).
    return { ok: true };
  }

  @Public()
  @Throttle(STRICT)
  @Post('reset-password')
  @HttpCode(200)
  async resetPassword(@Body({ schema: resetPasswordSchema }) body: ResetPasswordDto) {
    await this.auth.resetPassword(body.token, body.password);
    return { ok: true };
  }

  // ----------------------------------------------------------------- profile

  @Get('me')
  async me(@CurrentUser() user: AuthUser) {
    const full = await this.auth.getProfile(user.id);
    return { user: toPublicUser(full) };
  }

  @Patch('me')
  async updateMe(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateProfileSchema }) body: UpdateProfileDto,
  ) {
    const full = await this.auth.updateProfile(user.id, body);
    return { user: toPublicUser(full) };
  }
}