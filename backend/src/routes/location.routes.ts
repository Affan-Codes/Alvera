import { Router } from 'express';
import {
  lookupPincodeController,
  reverseGeocodeController,
} from '../controllers/location.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { addressMutationLimiter } from '../middlewares/rateLimiters.js';

const router = Router();

router.get('/pincode/:pincode', authenticate, addressMutationLimiter, lookupPincodeController);
router.get('/reverse', authenticate, addressMutationLimiter, reverseGeocodeController);

export default router;
