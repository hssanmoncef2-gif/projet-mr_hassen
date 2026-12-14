import type { AuthUser } from './decorators/auth.decorators.js';

type UserWithStaff = {
  id: string;
  type: 'PATIENT' | 'STAFF';
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  language: string;
  isActive: boolean;
  staffProfile?: {
    doctorId: string | null;
    role: {
      id: string;
      name: string;
      permissions: Array<{ permission: string }>;
    } | null;
  } | null;
};

/** Request-scoped auth principal (no secrets). */
export function toAuthUser(user: UserWithStaff): AuthUser {
  const role = user.staffProfile?.role ?? null;
  return {
    id: user.id,
    type: user.type,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    isActive: user.isActive,
    language: user.language,
    roleId: role?.id,
    roleName: role?.name,
    permissions: role?.permissions.map((p) => p.permission) ?? [],
    doctorId: user.staffProfile?.doctorId ?? undefined,
  };
}

/** Public user representation for API responses (never includes hashes). */
export function toPublicUser(user: UserWithStaff) {
  const base = {
    id: user.id,
    type: user.type,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    language: user.language,
  };
  if (user.type === 'STAFF' && user.staffProfile?.role) {
    return {
      ...base,
      staff: {
        roleId: user.staffProfile.role.id,
        roleName: user.staffProfile.role.name,
        permissions: user.staffProfile.role.permissions.map(
          (p) => p.permission,
        ),
        doctorId: user.staffProfile.doctorId,
      },
    };
  }
  return base;
}