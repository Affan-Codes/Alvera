import { Router } from 'express';
import {
  createAddressController,
  deleteAddressController,
  getMyAddressesController,
  setDefaultAddressController,
  updateAddressController,
} from '../controllers/address.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { addressMutationLimiter } from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody, validateParams } from '../middlewares/validate.js';
import {
  addressIdParamSchema,
  createAddressSchema,
  updateAddressSchema,
} from '../validators/address.validator.js';

const router = Router();

router.use(authenticate);

router.get('/', getMyAddressesController);
router.post(
  '/',
  enforceSameOrigin,
  csrfProtection,
  addressMutationLimiter,
  validateBody(createAddressSchema),
  createAddressController
);
router.patch(
  '/:id',
  enforceSameOrigin,
  csrfProtection,
  addressMutationLimiter,
  validateParams(addressIdParamSchema),
  validateBody(updateAddressSchema),
  updateAddressController
);
router.patch(
  '/:id/default',
  enforceSameOrigin,
  csrfProtection,
  addressMutationLimiter,
  validateParams(addressIdParamSchema),
  setDefaultAddressController
);
router.delete(
  '/:id',
  enforceSameOrigin,
  csrfProtection,
  addressMutationLimiter,
  validateParams(addressIdParamSchema),
  deleteAddressController
);

export default router;
