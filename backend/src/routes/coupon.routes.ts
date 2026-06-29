import { Router } from 'express';
import { validateCouponController } from '../controllers/coupon.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { couponValidationLimiter } from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody } from '../middlewares/validate.js';
import { validateCouponSchema } from '../validators/coupon.validator.js';

const router = Router();

router.use(authenticate);
router.post(
  '/validate',
  enforceSameOrigin,
  couponValidationLimiter,
  validateBody(validateCouponSchema),
  validateCouponController
);

export default router;
