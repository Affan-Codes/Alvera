import type { AuthenticatedUser } from './auth.types.js';
import type { IdempotencyContext } from './idempotency.types.js';
import type { AdminSubRole } from '../constants/rbac.constants.js';

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      correlationId?: string;
      requestStartTime?: number;
      rawBody?: string;
      idempotency?: IdempotencyContext;
      adminSubRole?: AdminSubRole;
    }
  }
}

export {};
