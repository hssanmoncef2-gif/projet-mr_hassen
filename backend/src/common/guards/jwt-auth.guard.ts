import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toAuthUser } from '../auth-user.js';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const header = request.headers?.authorization as string | undefined;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing bearer token');
    }

    let payload: { sub?: string };
    try {
      payload = await this.jwt.verifyAsync(header.slice(7));
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    if (!payload.sub) throw new UnauthorizedException('Invalid token payload');

    // Reload the user on every request: deactivation and permission changes
    // take effect immediately (spec §6: backend-enforced authorization).
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        staffProfile: {
          include: { role: { include: { permissions: true } } },
        },
      },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Account unavailable');
    }

    request.user = toAuthUser(user);
    return true;
  }
}