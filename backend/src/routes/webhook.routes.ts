import { Router } from 'express';
import {
  razorpayWebhookController,
  shiprocketWebhookController,
} from '../controllers/webhook.controller.js';
import { webhookLimiter } from '../middlewares/rateLimiters.js';

const router = Router();

router.post('/razorpay', webhookLimiter, razorpayWebhookController);
router.post('/shiprocket', webhookLimiter, shiprocketWebhookController);

export default router;
