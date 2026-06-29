import { Router } from 'express';
import { adjustInventoryController } from '../controllers/inventory.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { adminInventoryAdjustmentLimiter } from '../middlewares/rateLimiters.js';
import { requireAdmin } from '../middlewares/requireAdmin.middleware.js';
import { requirePermission } from '../middlewares/requirePermission.middleware.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams } from '../middlewares/validate.js';
import {
  adjustInventorySchema,
  inventoryVariantParamSchema,
} from '../validators/inventory.validator.js';

const router = Router();

router.patch(
  '/:variantId',
  authenticate,
  requireAdmin,
  requirePermission('inventory:adjust'),
  enforceSameOrigin,
  csrfProtection,
  adminInventoryAdjustmentLimiter,
  validateParams(inventoryVariantParamSchema),
  validateBody(adjustInventorySchema),
  adjustInventoryController
);

export default router;
