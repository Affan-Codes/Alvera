import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { liveness, readiness } from '../services/health.service.js';

export const livenessController = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await liveness();
    ApiResponse.success(res, data);
  }
);

export const readinessController = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await readiness();
    ApiResponse.success(res, data, data.ready ? 200 : 503);
  }
);
