import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { SECURITY_HEADERS } from '../constants/security.constants.js';
import {
  handleRazorpayWebhook,
  handleShiprocketWebhook,
} from '../services/webhook.service.js';

export const razorpayWebhookController = asyncHandler(
  async (req: Request, res: Response) => {
    const signature = req.header(SECURITY_HEADERS.RAZORPAY_SIGNATURE);
    const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
    await handleRazorpayWebhook(
      rawBody,
      signature,
      req.body as Record<string, unknown>
    );
    ApiResponse.success(res, { received: true });
  }
);

export const shiprocketWebhookController = asyncHandler(
  async (req: Request, res: Response) => {
    const signature = req.header(SECURITY_HEADERS.SHIPROCKET_SIGNATURE);
    const apiKey = req.header(SECURITY_HEADERS.SHIPROCKET_API_KEY);
    const rawBody = req.rawBody ?? JSON.stringify(req.body ?? {});
    await handleShiprocketWebhook(
      rawBody,
      signature,
      apiKey,
      req.body as Record<string, unknown>
    );
    ApiResponse.success(res, { received: true });
  }
);
