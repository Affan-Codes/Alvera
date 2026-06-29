import { Router } from 'express';
import {
  cancelOrderController,
  createOrderController,
  getMyOrdersController,
  getOrderController,
  getOrderTimelineController,
  requestReturnController,
} from '../controllers/order.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { requireIdempotency } from '../middlewares/idempotency.middleware.js';
import { orderCreationLimiter } from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.js';
import {
  createOrderSchema,
  listMyOrdersQuerySchema,
  orderIdParamSchema,
} from '../validators/order.validator.js';

const router = Router();

router.use(authenticate);
router.post(
  '/',
  orderCreationLimiter,
  requireIdempotency,
  enforceSameOrigin,
  csrfProtection,
  validateBody(createOrderSchema),
  createOrderController
);
router.get('/me', validateQuery(listMyOrdersQuerySchema), getMyOrdersController);
router.get('/:orderId/timeline', validateParams(orderIdParamSchema), getOrderTimelineController);
router.post(
  '/:orderId/return-request',
  orderCreationLimiter,
  enforceSameOrigin,
  csrfProtection,
  validateParams(orderIdParamSchema),
  requestReturnController
);
router.get('/:orderId', validateParams(orderIdParamSchema), getOrderController);
router.post(
  '/:orderId/cancel',
  orderCreationLimiter,
  enforceSameOrigin,
  csrfProtection,
  validateParams(orderIdParamSchema),
  cancelOrderController
);

export default router;
