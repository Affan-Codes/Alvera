import { describe, expect, it } from 'vitest';
import { validateCartSchema } from '../src/validators/cart.validator.js';

describe('cart validators', () => {
  it('accepts valid cart validation input', () => {
    const parsed = validateCartSchema.parse({
      items: [
        {
          variantId: '507f1f77bcf86cd799439011',
          quantity: 2,
        },
      ],
    });

    expect(parsed.items[0]?.quantity).toBe(2);
  });

  it('rejects invalid variant identifiers', () => {
    expect(() =>
      validateCartSchema.parse({
        items: [
          {
            variantId: 'bad-id',
            quantity: 1,
          },
        ],
      })
    ).toThrow();
  });
});
