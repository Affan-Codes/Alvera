import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import {
  createProviderOrder,
  verifyAndCapturePayment,
} from '../services/payment.service.js';
import type {
  CreateRazorpayOrderInput,
  VerifyPaymentInput,
} from '../validators/payment.validator.js';

export const createRazorpayOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const body = req.body as CreateRazorpayOrderInput;
    const result = await createProviderOrder(
      req.user.userId,
      req.user.role === 'ADMIN',
      body
    );
    ApiResponse.success(res, result, 201);
  }
);

export const verifyPaymentController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const body = req.body as VerifyPaymentInput;
    const result = await verifyAndCapturePayment(
      req.user.userId,
      req.user.role === 'ADMIN',
      body
    );
    ApiResponse.success(res, result);
  }
);
