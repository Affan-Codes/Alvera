import { describe, expect, it } from 'vitest';
import {
  adjustInventorySchema,
  inventoryVariantParamSchema,
} from '../src/validators/inventory.validator.js';

describe('inventory validators', () => {
  it('accepts a valid inventory adjustment payload', () => {
    const parsed = adjustInventorySchema.parse({
      delta: 5,
      reason: 'Restocked after warehouse count',
      lowStockThreshold: 3,
    });

    expect(parsed.delta).toBe(5);
    expect(parsed.lowStockThreshold).toBe(3);
  });

  it('rejects an invalid variant identifier param', () => {
    expect(() =>
      inventoryVariantParamSchema.parse({
        variantId: 'not-an-object-id',
      })
    ).toThrow();
  });
});
