import { Router } from 'express';
import {
  listPendingReviewsController,
  moderateReviewController,
} from '../controllers/review.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { requireAdmin } from '../middlewares/requireAdmin.middleware.js';
import { requirePermission } from '../middlewares/requirePermission.middleware.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.js';
import {
  moderateReviewSchema,
  reviewIdParamSchema,
  reviewListQuerySchema,
} from '../validators/review.validator.js';

const router = Router();

router.use(authenticate, requireAdmin);
router.get(
  '/pending',
  validateQuery(reviewListQuerySchema),
  requirePermission('reviews:moderate'),
  listPendingReviewsController
);
router.patch(
  '/:reviewId/moderate',
  enforceSameOrigin,
  csrfProtection,
  validateParams(reviewIdParamSchema),
  validateBody(moderateReviewSchema),
  requirePermission('reviews:moderate'),
  moderateReviewController
);

export default router;
