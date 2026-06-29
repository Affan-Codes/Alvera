import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { adjustInventory } from '../services/inventory.service.js';

export const adjustInventoryController = asyncHandler(
  async (req: Request, res: Response) => {
    const variantId = String(req.params.variantId);
    const result = await adjustInventory(
      variantId,
      req.body as {
        delta: number;
        reason: string;
        lowStockThreshold?: number;
        confirmationToken?: string;
      },
      req.user!.userId
    );
    ApiResponse.success(res, result);
  }
);
