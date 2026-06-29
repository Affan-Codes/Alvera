import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { previewCoupon } from '../services/coupon.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import type { ValidateCouponInput } from '../validators/coupon.validator.js';

export const validateCouponController = asyncHandler(async (req: Request, res: Response) => {
  const userId = req.user?.userId;
  if (!userId) {
    throw new UnauthorizedError('Unauthorized');
  }

  const result = await previewCoupon(userId, req.body as ValidateCouponInput);
  ApiResponse.success(res, result);
});
