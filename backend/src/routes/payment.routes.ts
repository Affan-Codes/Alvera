import { Router } from 'express';
import {
  createRazorpayOrderController,
  verifyPaymentController,
} from '../controllers/payment.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { requireIdempotency } from '../middlewares/idempotency.middleware.js';
import { orderCreationLimiter } from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody } from '../middlewares/validate.js';
import {
  createRazorpayOrderSchema,
  verifyPaymentSchema,
} from '../validators/payment.validator.js';

const router = Router();

router.use(authenticate);
router.post(
  '/razorpay/order',
  orderCreationLimiter,
  requireIdempotency,
  enforceSameOrigin,
  csrfProtection,
  validateBody(createRazorpayOrderSchema),
  createRazorpayOrderController
);
router.post(
  '/verify',
  orderCreationLimiter,
  requireIdempotency,
  enforceSameOrigin,
  csrfProtection,
  validateBody(verifyPaymentSchema),
  verifyPaymentController
);

export default router;
