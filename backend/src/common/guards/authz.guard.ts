import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from '../decorators/auth.decorators.js';
import {
  REQUIRE_PERMISSIONS_KEY,
  REQUIRE_ROLES_KEY,
  REQUIRE_USER_TYPE_KEY,
} from '../decorators/auth.decorators.js';

/**
 * Authorization guard (runs after JwtAuthGuard).
 * Fail-closed: routes that declare requirements without an authenticated
 * user are rejected.
 */
@Injectable()
export class AuthzGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const handler = context.getHandler();
    const cls = context.getClass();

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_PERMISSIONS_KEY,
      [handler, cls],
    );
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(
      REQUIRE_ROLES_KEY,
      [handler, cls],
    );
    const requiredUserType = this.reflector.getAllAndOverride<string>(
      REQUIRE_USER_TYPE_KEY,
      [handler, cls],
    );

    const hasRequirements =
      (requiredPermissions?.length ?? 0) > 0 ||
      (requiredRoles?.length ?? 0) > 0 ||
      !!requiredUserType;
    if (!hasRequirements) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) throw new UnauthorizedException();

    if (requiredUserType && user.type !== requiredUserType) {
      throw new ForbiddenException('Wrong account type for this route');
    }
    if (requiredRoles?.length && !requiredRoles.includes(user.roleName ?? '')) {
      throw new ForbiddenException('Insufficient role');
    }
    if (
      requiredPermissions?.length &&
      !requiredPermissions.every((p) => user.permissions.includes(p))
    ) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}