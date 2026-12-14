import {
  SetMetadata,
  createParamDecorator,
  ExecutionContext,
} from '@nestjs/common';

export const IS_PUBLIC_KEY = 'carevia:isPublic';
/** Marks a route as reachable without authentication. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const REQUIRE_PERMISSIONS_KEY = 'carevia:permissions';
/** Route requires ALL listed permissions (staff roles). */
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRE_PERMISSIONS_KEY, permissions);

export const REQUIRE_ROLES_KEY = 'carevia:roles';
/** Route requires one of the listed role names. */
export const RequireRoles = (...roles: string[]) =>
  SetMetadata(REQUIRE_ROLES_KEY, roles);

export const REQUIRE_USER_TYPE_KEY = 'carevia:userType';
/** Route requires a specific user type (PATIENT | STAFF). */
export const RequireUserType = (type: 'PATIENT' | 'STAFF') =>
  SetMetadata(REQUIRE_USER_TYPE_KEY, type);

/** Shape attached to `request.user` by JwtAuthGuard. */
export interface AuthUser {
  id: string;
  type: 'PATIENT' | 'STAFF';
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  language: string;
  /** Staff only: */
  roleId?: string;
  roleName?: string;
  permissions: string[];
  doctorId?: string;
}

export const CurrentUser = createParamDecorator(
  (
    data: keyof AuthUser | undefined,
    ctx: ExecutionContext,
  ): AuthUser | unknown => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    return data && user ? user[data] : user;
  },
);