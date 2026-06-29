import mongoose, { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORDER_STATUS } from '../src/constants/order.constants.js';
import { PAYMENT_STATUS } from '../src/constants/payment.constants.js';
import { OrderModel } from '../src/models/order.model.js';
import { PaymentModel } from '../src/models/payment.model.js';
import * as orderStatusHistoryService from '../src/services/orderStatusHistory.service.js';
import { verifyAndCapturePayment } from '../src/services/payment.service.js';

function mockSessionQuery<T>(value: T) {
  return {
    session: vi.fn().mockResolvedValue(value),
  } as never;
}

function createMockSession() {
  return {
    withTransaction: vi.fn(async (callback: () => Promise<void>) => {
      await callback();
    }),
    endSession: vi.fn(),
  };
}

describe('payment service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the current order status when a webhook already captured the payment', async () => {
    const orderId = new Types.ObjectId();
    const paymentId = new Types.ObjectId();
    const session = createMockSession();

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(orderStatusHistoryService, 'writeOrderStatusHistory').mockResolvedValue(undefined);
    vi.spyOn(OrderModel, 'findById')
      .mockResolvedValueOnce({
        _id: orderId,
        userId: 'user-1',
        totalAmount: 1000,
        status: ORDER_STATUS.PENDING_PAYMENT,
      } as never)
      .mockImplementationOnce(() =>
        mockSessionQuery({
          _id: orderId,
          totalAmount: 1000,
          status: ORDER_STATUS.CONFIRMED,
        })
      );
    vi.spyOn(PaymentModel, 'findOne').mockResolvedValue({
      _id: paymentId,
      amount: 1000,
      providerOrderId: 'order_rzp',
      providerPaymentId: null,
      status: PAYMENT_STATUS.CREATED,
    } as never);

    const capturedPayment = {
      _id: paymentId,
      amount: 1000,
      providerOrderId: 'order_rzp',
      providerPaymentId: 'pay_rzp',
      status: PAYMENT_STATUS.CAPTURED,
      save: vi.fn(),
    };
    vi.spyOn(PaymentModel, 'findById').mockImplementationOnce(() =>
      mockSessionQuery(capturedPayment)
    );

    const result = await verifyAndCapturePayment('user-1', false, {
      orderId: String(orderId),
      razorpayOrderId: 'order_rzp',
      razorpayPaymentId: 'pay_rzp',
      razorpaySignature: 'invalid-signature',
    });

    expect(result).toEqual({
      orderId: String(orderId),
      status: ORDER_STATUS.CONFIRMED,
    });
    expect(capturedPayment.save).not.toHaveBeenCalled();
    expect(orderStatusHistoryService.writeOrderStatusHistory).not.toHaveBeenCalled();
  });

  it('marks uncaptured payments as failed when the Razorpay signature is invalid', async () => {
    const orderId = new Types.ObjectId();
    const paymentId = new Types.ObjectId();
    const session = createMockSession();

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    const historySpy = vi
      .spyOn(orderStatusHistoryService, 'writeOrderStatusHistory')
      .mockResolvedValue(undefined);

    const txOrder = {
      _id: orderId,
      totalAmount: 1000,
      status: ORDER_STATUS.PENDING_PAYMENT,
      save: vi.fn().mockResolvedValue(undefined),
    };
    const txPayment = {
      _id: paymentId,
      amount: 1000,
      providerOrderId: 'order_rzp',
      providerPaymentId: null,
      status: PAYMENT_STATUS.CREATED,
      failedAt: undefined as Date | undefined,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(OrderModel, 'findById')
      .mockResolvedValueOnce({
        _id: orderId,
        userId: 'user-1',
        totalAmount: 1000,
        status: ORDER_STATUS.PENDING_PAYMENT,
      } as never)
      .mockImplementationOnce(() => mockSessionQuery(txOrder));
    vi.spyOn(PaymentModel, 'findOne').mockResolvedValue({
      _id: paymentId,
      amount: 1000,
      providerOrderId: 'order_rzp',
      providerPaymentId: null,
      status: PAYMENT_STATUS.CREATED,
    } as never);
    vi.spyOn(PaymentModel, 'findById').mockImplementationOnce(() => mockSessionQuery(txPayment));

    await expect(
      verifyAndCapturePayment('user-1', false, {
        orderId: String(orderId),
        razorpayOrderId: 'order_rzp',
        razorpayPaymentId: 'pay_rzp',
        razorpaySignature: 'invalid-signature',
      })
    ).rejects.toMatchObject({
      message: 'Invalid Razorpay payment signature',
    });

    expect(txPayment.status).toBe(PAYMENT_STATUS.FAILED);
    expect(txPayment.failedAt).toBeInstanceOf(Date);
    expect(txPayment.save).toHaveBeenCalledTimes(1);
    expect(txOrder.status).toBe(ORDER_STATUS.PAYMENT_FAILED);
    expect(txOrder.save).toHaveBeenCalledTimes(1);
    expect(historySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: String(orderId),
        fromStatus: ORDER_STATUS.PENDING_PAYMENT,
        toStatus: ORDER_STATUS.PAYMENT_FAILED,
        trigger: 'PAYMENT_SIGNATURE_INVALID',
      })
    );
  });
});
