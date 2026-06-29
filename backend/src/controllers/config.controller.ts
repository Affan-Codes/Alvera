import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { getCheckoutConfig } from '../services/config.service.js';

export const getCheckoutConfigController = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = getCheckoutConfig();
    ApiResponse.success(res, data);
  }
);
