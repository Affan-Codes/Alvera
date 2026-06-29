import { describe, expect, it } from 'vitest';
import { validateCouponSchema } from '../src/validators/coupon.validator.js';

describe('coupon validators', () => {
  it('accepts a valid coupon preview payload', () => {
    const parsed = validateCouponSchema.parse({
      couponCode: '  save15  ',
      items: [
        {
          variantId: '507f1f77bcf86cd799439011',
          quantity: 2,
        },
      ],
    });

    expect(parsed).toEqual({
      couponCode: 'SAVE15',
      items: [
        {
          variantId: '507f1f77bcf86cd799439011',
          quantity: 2,
        },
      ],
    });
  });

  it('rejects an invalid coupon code', () => {
    expect(() =>
      validateCouponSchema.parse({
        couponCode: '',
        items: [
          {
            variantId: '507f1f77bcf86cd799439011',
            quantity: 1,
          },
        ],
      })
    ).toThrow();
  });

  it('rejects an invalid variant identifier', () => {
    expect(() =>
      validateCouponSchema.parse({
        couponCode: 'SAVE15',
        items: [
          {
            variantId: 'not-an-object-id',
            quantity: 1,
          },
        ],
      })
    ).toThrow();
  });

  it('rejects quantities above the checkout cap', () => {
    expect(() =>
      validateCouponSchema.parse({
        couponCode: 'SAVE15',
        items: [
          {
            variantId: '507f1f77bcf86cd799439011',
            quantity: 21,
          },
        ],
      })
    ).toThrow();
  });
});
