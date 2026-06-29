import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { validateCart } from '../services/cart.service.js';
import { ApiResponse } from '../utils/apiResponse.js';
import type { ValidateCartInput } from '../validators/cart.validator.js';

export const validateCartController = asyncHandler(async (req: Request, res: Response) => {
  const result = await validateCart(req.body as ValidateCartInput);
  ApiResponse.success(res, result);
});
