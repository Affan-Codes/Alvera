import { Router } from 'express';
import {
  createProductController,
  createVariantController,
  deleteVariantController,
  getProductController,
  listProductsController,
  updateVariantController,
} from '../controllers/product.controller.js';
import {
  listProductReviewsController,
  upsertProductReviewController,
} from '../controllers/review.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { authorize } from '../middlewares/authorize.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { adminProductMutationLimiter } from '../middlewares/rateLimiters.js';
import { requireAdmin } from '../middlewares/requireAdmin.middleware.js';
import { requirePermission } from '../middlewares/requirePermission.middleware.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.js';
import {
  createProductSchema,
  createVariantSchema,
  deleteVariantSchema,
  listProductsQuerySchema,
  productIdParamSchema,
  productSlugParamSchema,
  updateVariantSchema,
  variantIdParamSchema,
} from '../validators/product.validator.js';
import { createReviewSchema, reviewListQuerySchema } from '../validators/review.validator.js';

const router = Router();

router.get('/', validateQuery(listProductsQuerySchema), listProductsController);
router.get(
  '/:productId/reviews',
  validateParams(productIdParamSchema),
  validateQuery(reviewListQuerySchema),
  listProductReviewsController
);
router.post(
  '/:productId/reviews',
  authenticate,
  validateParams(productIdParamSchema),
  validateBody(createReviewSchema),
  upsertProductReviewController
);
router.get('/:slug', validateParams(productSlugParamSchema), getProductController);
router.post(
  '/',
  authenticate,
  requireAdmin,
  requirePermission('products:create'),
  enforceSameOrigin,
  csrfProtection,
  adminProductMutationLimiter,
  validateBody(createProductSchema),
  createProductController
);
router.post(
  '/:productId/variants',
  authenticate,
  requireAdmin,
  requirePermission('variants:manage'),
  enforceSameOrigin,
  csrfProtection,
  adminProductMutationLimiter,
  validateParams(productIdParamSchema),
  validateBody(createVariantSchema),
  createVariantController
);
router.patch(
  '/:productId/variants/:variantId',
  authenticate,
  requireAdmin,
  requirePermission('variants:manage'),
  enforceSameOrigin,
  csrfProtection,
  adminProductMutationLimiter,
  validateParams(variantIdParamSchema),
  validateBody(updateVariantSchema),
  updateVariantController
);
router.delete(
  '/:productId/variants/:variantId',
  authenticate,
  requireAdmin,
  requirePermission('variants:manage'),
  enforceSameOrigin,
  csrfProtection,
  adminProductMutationLimiter,
  validateParams(variantIdParamSchema),
  validateBody(deleteVariantSchema),
  deleteVariantController
);

export default router;
