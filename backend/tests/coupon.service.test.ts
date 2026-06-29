import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { env } from '../src/config/env.js';
import { COUPON_TYPE } from '../src/constants/coupon.constants.js';
import { CouponRedemptionCounterModel } from '../src/models/couponRedemptionCounter.model.js';
import { CouponModel } from '../src/models/coupon.model.js';
import { CouponUsageModel } from '../src/models/couponUsage.model.js';
import { OrderModel } from '../src/models/order.model.js';
import * as cartService from '../src/services/cart.service.js';
import { previewCoupon, validateAndApplyCoupon } from '../src/services/coupon.service.js';
import { computeShippingPaise, computeTaxPaise } from '../src/utils/money.js';

function mockQuery<T>(value: T) {
  const query = {
    select: vi.fn().mockReturnThis(),
    session: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(value),
  };

  return query as never;
}

describe('coupon service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('previews a flat discount coupon with order-style totals', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [
        {
          productId: 'product-1',
          productName: 'Silk Kurta',
          productSlug: 'silk-kurta',
          variantId: 'variant-1',
          sku: 'SKU-1',
          size: 'M',
          color: 'blue',
          imageUrl: null,
          unitPricePaise: 20000,
          originalPricePaise: null,
          currency: 'INR',
          quantity: 2,
          maxStock: 5,
        },
      ],
      removedItems: [],
      summary: {
        itemCount: 2,
        subtotalPaise: 40000,
        currency: 'INR',
      },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        code: 'SAVE500',
        type: COUPON_TYPE.FLAT,
        value: 500,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: null,
        perUserLimit: 1,
        expiresAt: null,
        isActive: true,
        usageCount: 0,
      })
    );
    vi.spyOn(CouponRedemptionCounterModel, 'findOne').mockReturnValue(mockQuery(null));
    vi.spyOn(CouponUsageModel, 'countDocuments').mockResolvedValue(0 as never);

    const result = await previewCoupon('user-1', {
      couponCode: 'save500',
      items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 2 }],
    });

    const expectedTax = computeTaxPaise(40000, env.ORDER_TAX_RATE);
    const expectedShipping = computeShippingPaise(
      40000,
      env.ORDER_FREE_SHIPPING_THRESHOLD,
      env.ORDER_FLAT_SHIPPING_FEE
    );

    expect(result).toEqual({
      couponCode: 'SAVE500',
      discountAmount: 500,
      subtotal: 40000,
      taxAmount: expectedTax,
      shippingAmount: expectedShipping,
      totalAmount: Math.max(0, 40000 + expectedTax + expectedShipping - 500),
      currency: 'INR',
    });
  });

  it('previews a percentage coupon using basis points and max discount caps', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [
        {
          productId: 'product-1',
          productName: 'Silk Kurta',
          productSlug: 'silk-kurta',
          variantId: 'variant-1',
          sku: 'SKU-1',
          size: 'M',
          color: 'blue',
          imageUrl: null,
          unitPricePaise: 10000,
          originalPricePaise: null,
          currency: 'INR',
          quantity: 4,
          maxStock: 10,
        },
      ],
      removedItems: [],
      summary: {
        itemCount: 4,
        subtotalPaise: 40000,
        currency: 'INR',
      },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        code: 'SAVE15',
        type: COUPON_TYPE.PERCENTAGE,
        value: 1500,
        minOrderValue: 0,
        maxDiscountCap: 3000,
        globalUsageLimit: null,
        perUserLimit: 1,
        expiresAt: null,
        isActive: true,
        usageCount: 0,
      })
    );
    vi.spyOn(CouponRedemptionCounterModel, 'findOne').mockReturnValue(mockQuery(null));
    vi.spyOn(CouponUsageModel, 'countDocuments').mockResolvedValue(0 as never);

    const result = await previewCoupon('user-1', {
      couponCode: 'SAVE15',
      items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 4 }],
    });

    expect(result.discountAmount).toBe(3000);
  });

  it('rejects inactive coupons', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [{ variantId: 'variant-1' }] as never,
      removedItems: [],
      summary: { itemCount: 1, subtotalPaise: 10000, currency: 'INR' },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(mockQuery(null));

    await expect(
      previewCoupon('user-1', {
        couponCode: 'SAVE10',
        items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 1 }],
      })
    ).rejects.toMatchObject({
      message: 'Invalid or inactive coupon',
    });
  });

  it('rejects expired coupons', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [{ variantId: 'variant-1' }] as never,
      removedItems: [],
      summary: { itemCount: 1, subtotalPaise: 10000, currency: 'INR' },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        code: 'OLD10',
        type: COUPON_TYPE.FLAT,
        value: 500,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: null,
        perUserLimit: 1,
        expiresAt: new Date(Date.now() - 60_000),
        isActive: true,
        usageCount: 0,
      })
    );

    await expect(
      previewCoupon('user-1', {
        couponCode: 'OLD10',
        items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 1 }],
      })
    ).rejects.toMatchObject({
      message: 'Coupon has expired',
    });
  });

  it('rejects coupons below the minimum order value', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [{ variantId: 'variant-1' }] as never,
      removedItems: [],
      summary: { itemCount: 1, subtotalPaise: 9000, currency: 'INR' },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        code: 'SAVE10',
        type: COUPON_TYPE.FLAT,
        value: 500,
        minOrderValue: 10000,
        maxDiscountCap: null,
        globalUsageLimit: null,
        perUserLimit: 1,
        expiresAt: null,
        isActive: true,
        usageCount: 0,
      })
    );

    await expect(
      previewCoupon('user-1', {
        couponCode: 'SAVE10',
        items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 1 }],
      })
    ).rejects.toMatchObject({
      message: 'Order does not meet coupon minimum value',
    });
  });

  it('rejects coupons that have exhausted the global limit', async () => {
    vi.spyOn(cartService, 'validateCart').mockResolvedValue({
      items: [{ variantId: 'variant-1' }] as never,
      removedItems: [],
      summary: { itemCount: 1, subtotalPaise: 15000, currency: 'INR' },
    });
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        code: 'FULL10',
        type: COUPON_TYPE.FLAT,
        value: 500,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: 10,
        perUserLimit: 1,
        expiresAt: null,
        isActive: true,
        usageCount: 10,
      })
    );
    vi.spyOn(CouponRedemptionCounterModel, 'findOne').mockReturnValue(mockQuery(null));
    vi.spyOn(CouponUsageModel, 'countDocuments').mockResolvedValue(0 as never);

    await expect(
      previewCoupon('user-1', {
        couponCode: 'FULL10',
        items: [{ variantId: '507f1f77bcf86cd799439011', quantity: 1 }],
      })
    ).rejects.toMatchObject({
      message: 'Coupon usage limit exceeded',
    });
  });

  it('treats perUserLimit zero as unlimited', async () => {
    const couponId = new Types.ObjectId();

    vi.spyOn(OrderModel, 'findById').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        userId: 'user-1',
        subtotal: 20000,
      })
    );
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: couponId,
        code: 'OPEN',
        type: COUPON_TYPE.FLAT,
        value: 750,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: null,
        perUserLimit: 0,
        expiresAt: null,
        isActive: true,
        usageCount: 3,
      })
    );
    vi.spyOn(CouponUsageModel, 'create').mockResolvedValue([] as never);
    const counterUpdateSpy = vi.spyOn(CouponRedemptionCounterModel, 'updateOne');
    const couponUpdateSpy = vi
      .spyOn(CouponModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);

    const result = await validateAndApplyCoupon(
      'user-1',
      '507f1f77bcf86cd799439011',
      'OPEN',
      {} as never
    );

    expect(result.discountAmount).toBe(750);
    expect(counterUpdateSpy).not.toHaveBeenCalled();
    expect(couponUpdateSpy).toHaveBeenCalledTimes(1);
  });

  it('does not double increment usage for duplicate per-order applications', async () => {
    const couponId = new Types.ObjectId();

    vi.spyOn(OrderModel, 'findById').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        userId: 'user-1',
        subtotal: 20000,
      })
    );
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: couponId,
        code: 'SAVE10',
        type: COUPON_TYPE.PERCENTAGE,
        value: 1000,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: 100,
        perUserLimit: 1,
        expiresAt: null,
        isActive: true,
        usageCount: 4,
      })
    );
    vi.spyOn(CouponUsageModel, 'create').mockRejectedValue({ code: 11000 });
    const counterUpdateSpy = vi.spyOn(CouponRedemptionCounterModel, 'updateOne');
    const couponUpdateSpy = vi.spyOn(CouponModel, 'updateOne');

    const result = await validateAndApplyCoupon(
      'user-1',
      '507f1f77bcf86cd799439011',
      'SAVE10',
      {} as never
    );

    expect(result.discountAmount).toBe(2000);
    expect(counterUpdateSpy).not.toHaveBeenCalled();
    expect(couponUpdateSpy).not.toHaveBeenCalled();
  });

  it('retries per-user reservation after a counter duplicate-key race', async () => {
    const couponId = new Types.ObjectId();

    vi.spyOn(OrderModel, 'findById').mockReturnValue(
      mockQuery({
        _id: new Types.ObjectId(),
        userId: 'user-1',
        subtotal: 25000,
      })
    );
    vi.spyOn(CouponModel, 'findOne').mockReturnValue(
      mockQuery({
        _id: couponId,
        code: 'SAVE10',
        type: COUPON_TYPE.FLAT,
        value: 1000,
        minOrderValue: 0,
        maxDiscountCap: null,
        globalUsageLimit: 100,
        perUserLimit: 2,
        expiresAt: null,
        isActive: true,
        usageCount: 4,
      })
    );
    vi.spyOn(CouponUsageModel, 'create').mockResolvedValue([] as never);
    const counterUpdateSpy = vi
      .spyOn(CouponRedemptionCounterModel, 'updateOne')
      .mockResolvedValueOnce({ modifiedCount: 0 } as never)
      .mockResolvedValueOnce({ modifiedCount: 1 } as never);
    vi.spyOn(CouponRedemptionCounterModel, 'findOne').mockReturnValue(mockQuery(null));
    vi.spyOn(CouponUsageModel, 'countDocuments').mockReturnValue({
      session: vi.fn().mockResolvedValue(1),
    } as never);
    vi.spyOn(CouponRedemptionCounterModel, 'create').mockRejectedValue({ code: 11000 });
    const couponUpdateSpy = vi
      .spyOn(CouponModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);

    const result = await validateAndApplyCoupon(
      'user-1',
      '507f1f77bcf86cd799439011',
      'SAVE10',
      {} as never
    );

    expect(result.discountAmount).toBe(1000);
    expect(counterUpdateSpy).toHaveBeenCalledTimes(2);
    expect(couponUpdateSpy).toHaveBeenCalledTimes(1);
  });
});
