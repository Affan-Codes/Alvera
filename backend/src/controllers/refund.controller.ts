import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import type { CreateRefundInput } from '../validators/refund.validator.js';
import { createFullRefund } from '../services/refund.service.js';

export const createRefundController = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    const orderId = String(req.params.orderId);
    const body = req.body as CreateRefundInput;
    const result = await createFullRefund(req.user.userId, orderId, body);
    ApiResponse.success(res, result, 201);
  }
);
