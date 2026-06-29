import { Router } from 'express';
import { validateCartController } from '../controllers/cart.controller.js';
import { cartValidationLimiter } from '../middlewares/rateLimiters.js';
import { validateBody } from '../middlewares/validate.js';
import { validateCartSchema } from '../validators/cart.validator.js';

const router = Router();

router.post('/validate', cartValidationLimiter, validateBody(validateCartSchema), validateCartController);

export default router;
