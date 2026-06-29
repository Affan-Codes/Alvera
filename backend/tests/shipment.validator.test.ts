import { describe, expect, it } from 'vitest';
import { shipmentOrderIdParamSchema } from '../src/validators/shipment.validator.js';

describe('shipment validators', () => {
  it('accepts a valid shipment order identifier param', () => {
    const parsed = shipmentOrderIdParamSchema.parse({
      orderId: '507f1f77bcf86cd799439011',
    });

    expect(parsed.orderId).toBe('507f1f77bcf86cd799439011');
  });

  it('rejects an invalid shipment order identifier param', () => {
    expect(() =>
      shipmentOrderIdParamSchema.parse({
        orderId: 'not-an-object-id',
      })
    ).toThrow();
  });
});
