import { Router } from 'express';
import { getCheckoutConfigController } from '../controllers/config.controller.js';

const router = Router();

router.get('/checkout', getCheckoutConfigController);

export default router;
