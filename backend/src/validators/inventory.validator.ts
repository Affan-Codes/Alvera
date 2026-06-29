import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const inventoryVariantParamSchema = z
  .object({
    variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
  })
  .strict();

export const adjustInventorySchema = z
  .object({
    delta: z.number().int(),
    reason: z.string().trim().min(10).max(500),
    lowStockThreshold: z.number().int().min(0).optional(),
  })
  .strict();
