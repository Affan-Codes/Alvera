import mongoose, { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORDER_STATUS } from '../src/constants/order.constants.js';
import { PAYMENT_STATUS } from '../src/constants/payment.constants.js';
import { AddressModel } from '../src/models/address.model.js';
import { CouponRedemptionCounterModel } from '../src/models/couponRedemptionCounter.model.js';
import { CouponModel } from '../src/models/coupon.model.js';
import { CouponUsageModel } from '../src/models/couponUsage.model.js';
import { OrderItemModel } from '../src/models/orderItem.model.js';
import { OrderModel } from '../src/models/order.model.js';
import { PaymentModel } from '../src/models/payment.model.js';
import { ProductModel } from '../src/models/product.model.js';
import { ProductVariantModel } from '../src/models/productVariant.model.js';
import { UserModel } from '../src/models/user.model.js';
import * as auditService from '../src/services/audit.service.js';
import * as orderStatusHistoryService from '../src/services/orderStatusHistory.service.js';
import { cancelOrder, createOrder, listMyOrders } from '../src/services/order.service.js';

function createMockSession() {
  return {
    withTransaction: vi.fn(async (callback: () => Promise<unknown>) => callback()),
    endSession: vi.fn(),
  };
}

function mockChainedQuery<T>(value: T) {
  const query = {
    select: vi.fn().mockReturnThis(),
    sort: vi.fn().mockReturnThis(),
    skip: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    session: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(value),
  };

  return query as never;
}

function mockSessionQuery<T>(value: T) {
  return {
    session: vi.fn().mockResolvedValue(value),
  } as never;
}

describe('order service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reverses coupon usage counters when a coupon-applied order is cancelled', async () => {
    const orderId = new Types.ObjectId();
    const couponId = new Types.ObjectId();
    const counterId = new Types.ObjectId();
    const session = createMockSession();
    const order = {
      _id: orderId,
      userId: 'user-1',
      status: ORDER_STATUS.PENDING_PAYMENT,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(OrderModel, 'findById').mockImplementation(() => mockSessionQuery(order));
    vi.spyOn(PaymentModel, 'findOne').mockImplementation(() => mockSessionQuery(null));
    vi.spyOn(CouponUsageModel, 'findOneAndDelete').mockReturnValue(
      mockChainedQuery({ couponId })
    );
    const couponUpdateSpy = vi
      .spyOn(CouponModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);
    vi.spyOn(CouponRedemptionCounterModel, 'findOne').mockReturnValue(
      mockChainedQuery({
        _id: counterId,
        usageCount: 2,
      })
    );
    const counterUpdateSpy = vi
      .spyOn(CouponRedemptionCounterModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);
    const counterDeleteSpy = vi
      .spyOn(CouponRedemptionCounterModel, 'deleteOne')
      .mockResolvedValue({ deletedCount: 0 } as never);
    const historySpy = vi
      .spyOn(orderStatusHistoryService, 'writeOrderStatusHistory')
      .mockResolvedValue(undefined);

    await cancelOrder(String(orderId), 'user-1');

    expect(order.status).toBe(ORDER_STATUS.CANCELLED);
    expect(order.save).toHaveBeenCalledWith({ session });
    expect(CouponUsageModel.findOneAndDelete).toHaveBeenCalledWith({
      orderId: String(orderId),
      userId: 'user-1',
    });
    expect(couponUpdateSpy).toHaveBeenCalledWith(
      { _id: couponId, usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
      { session }
    );
    expect(counterUpdateSpy).toHaveBeenCalledWith(
      { _id: counterId, usageCount: { $gt: 0 } },
      { $inc: { usageCount: -1 } },
      { session }
    );
    expect(counterDeleteSpy).not.toHaveBeenCalled();
    expect(historySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: String(orderId),
        fromStatus: ORDER_STATUS.PENDING_PAYMENT,
        toStatus: ORDER_STATUS.CANCELLED,
        trigger: 'USER_CANCEL',
      })
    );
  });

  it('treats coupon release as a safe no-op when no usage marker exists', async () => {
    const orderId = new Types.ObjectId();
    const session = createMockSession();
    const order = {
      _id: orderId,
      userId: 'user-1',
      status: ORDER_STATUS.PENDING_PAYMENT,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(OrderModel, 'findById').mockImplementation(() => mockSessionQuery(order));
    vi.spyOn(PaymentModel, 'findOne').mockImplementation(() => mockSessionQuery(null));
    vi.spyOn(CouponUsageModel, 'findOneAndDelete').mockReturnValue(mockChainedQuery(null));
    const couponUpdateSpy = vi.spyOn(CouponModel, 'updateOne');
    const counterFindSpy = vi.spyOn(CouponRedemptionCounterModel, 'findOne');
    vi.spyOn(orderStatusHistoryService, 'writeOrderStatusHistory').mockResolvedValue(undefined);

    await cancelOrder(String(orderId), 'user-1');

    expect(couponUpdateSpy).not.toHaveBeenCalled();
    expect(counterFindSpy).not.toHaveBeenCalled();
  });

  it('blocks cancellation when an active payment attempt already exists', async () => {
    const orderId = new Types.ObjectId();
    const session = createMockSession();
    const order = {
      _id: orderId,
      userId: 'user-1',
      status: ORDER_STATUS.PENDING_PAYMENT,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(OrderModel, 'findById').mockImplementation(() => mockSessionQuery(order));
    vi.spyOn(PaymentModel, 'findOne').mockImplementation(() =>
      mockSessionQuery({
        status: PAYMENT_STATUS.PENDING_PROVIDER,
        providerOrderId: 'order_rzp_123',
      })
    );
    const couponReleaseSpy = vi.spyOn(CouponUsageModel, 'findOneAndDelete');

    await expect(cancelOrder(String(orderId), 'user-1')).rejects.toMatchObject({
      message:
        'Cannot cancel an order with an active payment attempt. Please wait for payment to complete or fail.',
    });

    expect(order.save).not.toHaveBeenCalled();
    expect(couponReleaseSpy).not.toHaveBeenCalled();
  });

  it('retries order creation when orderNumber allocation collides', async () => {
    const userId = 'user-1';
    const addressId = new Types.ObjectId();
    const variantId = new Types.ObjectId();
    const productId = new Types.ObjectId();
    const orderId = new Types.ObjectId();
    const sessionOne = createMockSession();
    const sessionTwo = createMockSession();

    vi.spyOn(mongoose, 'startSession')
      .mockResolvedValueOnce(sessionOne as never)
      .mockResolvedValueOnce(sessionTwo as never);
    vi.spyOn(UserModel, 'findById').mockReturnValue(
      mockChainedQuery({
        _id: userId,
        isPhoneVerified: true,
      })
    );
    vi.spyOn(AddressModel, 'findOne').mockReturnValue(
      mockChainedQuery({
        _id: addressId,
        fullName: 'Aaysha',
        phone: '9999999999',
        line1: '123 Main Street',
        line2: null,
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400001',
        country: 'IN',
      })
    );
    vi.spyOn(ProductVariantModel, 'find').mockReturnValue(
      mockChainedQuery([
        {
          _id: variantId,
          productId,
          sku: 'SKU-1',
          price: 2500,
          salePrice: null,
          size: 'M',
          color: 'Blue',
          thumbnailUrl: null,
          isActive: true,
        },
      ])
    );
    vi.spyOn(ProductModel, 'find').mockReturnValue(
      mockChainedQuery([
        {
          _id: productId,
          name: 'Silk Kurta',
          isActive: true,
        },
      ])
    );
    const orderCreateSpy = vi
      .spyOn(OrderModel, 'create')
      .mockRejectedValueOnce({ code: 11000, keyPattern: { orderNumber: 1 } } as never)
      .mockResolvedValueOnce([
        {
          _id: orderId,
          orderNumber: 'ALV-20260413-ABC12345',
          totalAmount: 2500,
          couponDiscountAmount: 0,
        },
      ] as never);
    const insertManySpy = vi.spyOn(OrderItemModel, 'insertMany').mockResolvedValue([] as never);
    const auditSpy = vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);

    const result = await createOrder(userId, {
      items: [{ variantId: String(variantId), quantity: 1 }],
      addressId: String(addressId),
    });

    expect(result).toEqual({
      orderId: String(orderId),
      orderNumber: 'ALV-20260413-ABC12345',
    });
    expect(orderCreateSpy).toHaveBeenCalledTimes(2);
    expect(insertManySpy).toHaveBeenCalledTimes(1);
    expect(auditSpy).toHaveBeenCalledTimes(1);
    expect(sessionOne.endSession).toHaveBeenCalledTimes(1);
    expect(sessionTwo.endSession).toHaveBeenCalledTimes(1);
  });

  it('returns paymentStatus for order summaries in listMyOrders', async () => {
    const orderId = new Types.ObjectId();
    const userObjectId = new Types.ObjectId();
    const createdAt = new Date('2026-04-13T10:00:00.000Z');

    vi.spyOn(OrderModel, 'find').mockReturnValue(
      mockChainedQuery([
        {
          _id: orderId,
          orderNumber: 'ALV-20260413-ORDER001',
          userId: userObjectId,
          status: ORDER_STATUS.PENDING_PAYMENT,
          currency: 'INR',
          subtotal: 2500,
          taxAmount: 450,
          shippingAmount: 0,
          totalAmount: 2950,
          couponCode: null,
          couponDiscountAmount: 0,
          couponSnapshot: null,
          shippingFullName: 'Aaysha',
          shippingPhone: '9999999999',
          shippingLine1: '123 Main Street',
          shippingLine2: null,
          shippingCity: 'Mumbai',
          shippingState: 'Maharashtra',
          shippingPincode: '400001',
          shippingCountry: 'IN',
          paidAt: null,
          placedAt: createdAt,
          createdAt,
          updatedAt: createdAt,
        },
      ])
    );
    vi.spyOn(OrderModel, 'countDocuments').mockResolvedValue(1 as never);
    vi.spyOn(PaymentModel, 'find').mockReturnValue(
      mockChainedQuery([
        {
          orderId,
          status: PAYMENT_STATUS.CAPTURED,
          createdAt,
        },
      ])
    );

    const result = await listMyOrders(String(userObjectId), 1, 20);

    expect(result.total).toBe(1);
    expect(result.orders).toHaveLength(1);
    expect(result.orders[0]).toMatchObject({
      _id: String(orderId),
      id: String(orderId),
      paymentStatus: PAYMENT_STATUS.CAPTURED,
    });
  });
});
