import { Router } from 'express';
import { createRefundController } from '../controllers/refund.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { requireIdempotency } from '../middlewares/idempotency.middleware.js';
import { requireAdmin } from '../middlewares/requireAdmin.middleware.js';
import { requirePermission } from '../middlewares/requirePermission.middleware.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams } from '../middlewares/validate.js';
import { createRefundSchema, refundOrderParamSchema } from '../validators/refund.validator.js';

const router = Router();

router.use(authenticate, requireAdmin);
router.post(
  '/:orderId',
  enforceSameOrigin,
  csrfProtection,
  requirePermission('refunds:create'),
  requireIdempotency,
  validateParams(refundOrderParamSchema),
  validateBody(createRefundSchema),
  createRefundController
);

export default router;
