import { describe, expect, it } from 'vitest';
import { COUPON_TYPE } from '../src/constants/coupon.constants.js';
import {
  adminCouponIdParamSchema,
  createAdminCouponSchema,
  updateAdminCouponSchema,
} from '../src/validators/admin.validator.js';

describe('admin validators', () => {
  it('accepts a valid create-coupon payload', () => {
    const parsed = createAdminCouponSchema.parse({
      code: '  summer25  ',
      type: COUPON_TYPE.PERCENTAGE,
      value: 12.5,
      minOrderValue: 499.99,
      maxDiscountCap: 750,
      globalUsageLimit: 100,
      perUserLimit: 2,
      expiresAt: '2099-01-01T00:00:00.000Z',
      isActive: true,
    });

    expect(parsed.code).toBe('summer25');
    expect(parsed.value).toBe(12.5);
    expect(parsed.minOrderValue).toBe(499.99);
    expect(parsed.maxDiscountCap).toBe(750);
  });

  it('rejects percentage values above 100', () => {
    expect(() =>
      createAdminCouponSchema.parse({
        code: 'save150',
        type: COUPON_TYPE.PERCENTAGE,
        value: 150,
      })
    ).toThrow();
  });

  it('requires at least one field for coupon updates', () => {
    expect(() => updateAdminCouponSchema.parse({})).toThrow();
  });

  it('rejects invalid coupon ids', () => {
    expect(() =>
      adminCouponIdParamSchema.parse({
        couponId: 'not-an-object-id',
      })
    ).toThrow();
  });
});
