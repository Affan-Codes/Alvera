import type { UserRole } from '../constants/auth.constants.js';
import type { AdminSubRole } from '../constants/rbac.constants.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  phone: string | null;
  sessionVersion: number;
  sessionJti: string;
  adminSubRole?: AdminSubRole;
}

export interface JwtAccessPayload {
  userId: string;
  email: string;
  role: UserRole;
  isPhoneVerified: boolean;
  sessionVersion: number;
  sessionJti: string;
  adminSubRole?: AdminSubRole;
  type: 'ACCESS';
}

export interface JwtRefreshPayload {
  userId: string;
  email: string;
  role: UserRole;
  isPhoneVerified: boolean;
  sessionVersion: number;
  jti: string;
  type: 'REFRESH';
}
