import { USER_ROLES } from '../constants/auth.constants.js';
import { authorize } from './authorize.middleware.js';

export const requireAdmin = authorize(USER_ROLES.ADMIN);
