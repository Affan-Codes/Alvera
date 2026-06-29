import mongoose, { type ClientSession } from 'mongoose';
import { env } from '../config/env.js';
import { razorpayClient } from '../config/razorpay.js';
import { ORDER_ALLOWED_TRANSITIONS, ORDER_STATUS } from '../constants/order.constants.js';
import {
  PAYMENT_ALLOWED_TRANSITIONS,
  PAYMENT_PROVIDER,
  PAYMENT_STATUS,
} from '../constants/payment.constants.js';
import { InventoryModel } from '../models/inventory.model.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { PaymentModel } from '../models/payment.model.js';
import { ShipmentModel } from '../models/shipment.model.js';
import type {
  CreateRazorpayOrderInput,
  VerifyPaymentInput,
} from '../validators/payment.validator.js';
import { hmacHex, safeEqual } from '../utils/crypto.js';
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { createShipmentForOrder } from './shipment.service.js';
import { writeOrderStatusHistory } from './orderStatusHistory.service.js';
import { logger } from '../utils/logger.js';

interface RazorpayOrderResult {
  id: string;
  amount: number;
  currency: string;
}

interface ExistingProviderPayment {
  providerOrderId?: string | null;
  amount: number;
  currency: string;
  status: CreateProviderOrderStatus;
}

type PaymentStatusValue = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];
type OrderStatusValue = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];
type CreateProviderOrderStatus = PaymentStatusValue | 'FREE_ORDER';

class StockConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StockConflictError';
  }
}

function isStockConflictError(error: unknown): error is StockConflictError {
  return error instanceof StockConflictError;
}

function amountsMatch(orderTotal: number, paymentAmount: number): boolean {
  return orderTotal === paymentAmount;
}

function isSettledPaymentStatus(status: PaymentStatusValue): boolean {
  return (
    status === PAYMENT_STATUS.CAPTURED ||
    status === PAYMENT_STATUS.REFUND_PENDING ||
    status === PAYMENT_STATUS.REFUNDED
  );
}

function isDuplicateKeyError(error: unknown): error is { code?: number } {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: number }).code === 11000
  );
}

function transitionPaymentStatus(
  payment: { status: (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS] },
  target: (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS]
): void {
  assertTransition(payment.status, target, PAYMENT_ALLOWED_TRANSITIONS, 'payment');
  payment.status = target;
}

function transitionOrderStatus(
  order: { status: (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS] },
  target: (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS]
): void {
  assertTransition(order.status, target, ORDER_ALLOWED_TRANSITIONS, 'order');
  order.status = target;
}

async function decrementInventoryWithVersion(
  variantId: unknown,
  quantity: number,
  session: ClientSession,
  sku: string
): Promise<void> {
  const inventory = await InventoryModel.findOne({ variantId })
    .session(session)
    .select('_id stock version')
    .lean();
  if (!inventory || inventory.stock < quantity) {
    throw new StockConflictError(`Insufficient inventory for SKU ${sku}`);
  }

  const updateResult = await InventoryModel.updateOne(
    {
      _id: inventory._id,
      version: inventory.version,
      stock: { $gte: quantity },
    },
    { $inc: { stock: -quantity, version: 1 } },
    { session }
  );

  if (updateResult.modifiedCount !== 1) {
    throw new StockConflictError(`Inventory version conflict for SKU ${sku}`);
  }
}

type CaptureApplyResult = 'APPLIED' | 'NOOP' | 'STOCK_CONFLICT';

interface ApplyCapturedPaymentInput {
  orderId: string;
  providerOrderId: string;
  providerPaymentId: string;
  actorId: string;
  signatureVerified: boolean;
}

interface InvalidSignatureResolution {
  orderId: string;
  status: OrderStatusValue;
  paymentAlreadySettled: boolean;
}

async function markPaymentStockConflictAsFailed(
  orderId: string,
  paymentId: string,
  providerPaymentId: string,
  signatureVerified: boolean,
  actorId: string
): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(session);
      const payment = await PaymentModel.findById(paymentId).session(session);
      if (!order || !payment) {
        throw new NotFoundError('Order/payment missing for stock conflict marking');
      }

      if (
        payment.status === PAYMENT_STATUS.CAPTURED ||
        payment.status === PAYMENT_STATUS.REFUND_PENDING ||
        payment.status === PAYMENT_STATUS.REFUNDED
      ) {
        return;
      }

      if (payment.providerPaymentId && payment.providerPaymentId !== providerPaymentId) {
        throw new ConflictError('Provider payment mismatch');
      }

      payment.providerPaymentId = providerPaymentId;
      payment.signatureVerified = payment.signatureVerified || signatureVerified;

      if (
        payment.status === PAYMENT_STATUS.CREATED ||
        payment.status === PAYMENT_STATUS.AUTHORIZED
      ) {
        transitionPaymentStatus(payment, PAYMENT_STATUS.FAILED);
        payment.failedAt = new Date();
      }

      let orderStatusChanged = false;
      const previousOrderStatus = order.status;
      if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
        transitionOrderStatus(order, ORDER_STATUS.PAYMENT_FAILED);
        orderStatusChanged = true;
      }

      await payment.save({ session });
      await order.save({ session });

      if (orderStatusChanged) {
        await writeOrderStatusHistory({
          orderId: String(order._id),
          fromStatus: previousOrderStatus,
          toStatus: order.status,
          triggeredBy: actorId,
          trigger: 'PAYMENT_STOCK_CONFLICT',
          session,
        });
      }
    });
  } finally {
    session.endSession();
  }

  await writeAuditEvent({
    eventType: 'PAYMENT_STOCK_CONFLICT',
    actorId,
    entityType: 'PAYMENT',
    entityId: paymentId,
    payloadHash: hmacHex('payment_stock_conflict', `${orderId}:${providerPaymentId}`),
    metadata: {
      orderId,
      providerPaymentId,
      status: PAYMENT_STATUS.FAILED,
    },
  });
}

export async function applyCapturedPaymentForOrder(
  input: ApplyCapturedPaymentInput
): Promise<CaptureApplyResult> {
  const paymentRef = await PaymentModel.findOne({
    orderId: input.orderId,
    providerOrderId: input.providerOrderId,
  })
    .select('_id')
    .lean();
  if (!paymentRef) {
    throw new NotFoundError('Payment record not found');
  }

  const paymentId = String(paymentRef._id);
  let applied = false;
  const session = await mongoose.startSession();
  try {
    try {
      await session.withTransaction(async () => {
        const order = await OrderModel.findById(input.orderId).session(session);
        const payment = await PaymentModel.findById(paymentId).session(session);
        if (!payment || !order) throw new NotFoundError('Order/payment missing');

        if (!amountsMatch(order.totalAmount, payment.amount)) {
          throw new ConflictError('Payment amount mismatch');
        }
        if (payment.providerOrderId !== input.providerOrderId) {
          throw new ConflictError('Provider order mismatch');
        }
        if (payment.providerPaymentId && payment.providerPaymentId !== input.providerPaymentId) {
          throw new ConflictError('Provider payment mismatch');
        }

        if (
          payment.status === PAYMENT_STATUS.CAPTURED
        ) {
          if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
            throw new ConflictError(
              'Payment captured without inventory-backed order transition'
            );
          }
          return;
        }

        if (
          payment.status === PAYMENT_STATUS.REFUND_PENDING ||
          payment.status === PAYMENT_STATUS.REFUNDED
        ) {
          return;
        }

        if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
          return;
        }

        payment.providerPaymentId = input.providerPaymentId;
        payment.signatureVerified = payment.signatureVerified || input.signatureVerified;

        if (payment.status === PAYMENT_STATUS.CREATED) {
          transitionPaymentStatus(payment, PAYMENT_STATUS.AUTHORIZED);
        }

        const items = await OrderItemModel.find({ orderId: order._id }).session(session);
        for (const item of items) {
          await decrementInventoryWithVersion(
            item.variantId,
            item.quantity,
            session,
            item.sku
          );
        }

        transitionPaymentStatus(payment, PAYMENT_STATUS.CAPTURED);
        payment.capturedAt = new Date();
        await payment.save({ session });

        const previousOrderStatus = order.status;
        transitionOrderStatus(order, ORDER_STATUS.CONFIRMED);
        order.paidAt = new Date();
        await order.save({ session });
        await writeOrderStatusHistory({
          orderId: String(order._id),
          fromStatus: previousOrderStatus,
          toStatus: order.status,
          triggeredBy: input.actorId,
          trigger: 'PAYMENT_CAPTURE',
          session,
        });

        await ShipmentModel.updateOne(
          { orderId: order._id },
          {
            $setOnInsert: {
              orderId: order._id,
              provider: 'SHIPROCKET',
              status: 'PENDING',
            },
          },
          { upsert: true, session }
        );

        applied = true;
      });
    } catch (error) {
      if (isStockConflictError(error)) {
        await markPaymentStockConflictAsFailed(
          input.orderId,
          paymentId,
          input.providerPaymentId,
          input.signatureVerified,
          input.actorId
        );
        return 'STOCK_CONFLICT';
      }
      throw error;
    }
  } finally {
    session.endSession();
  }

  if (!applied) {
    return 'NOOP';
  }

  await writeAuditEvent({
    eventType: 'PAYMENT_CAPTURED',
    actorId: input.actorId,
    entityType: 'PAYMENT',
    entityId: paymentId,
    payloadHash: hmacHex('payment', input.providerPaymentId),
    metadata: { orderId: input.orderId },
  });

  try {
    await createShipmentForOrder(input.orderId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error('Shipment creation failed after payment capture', {
      orderId: input.orderId,
      error: message,
    });
    await writeAuditEvent({
      eventType: 'SHIPMENT_CREATE_FAILED',
      actorId: input.actorId,
      entityType: 'ORDER',
      entityId: input.orderId,
      payloadHash: hmacHex('shipment_create_failed', `${input.orderId}:${message}`),
      metadata: {
        orderId: input.orderId,
        reason: message,
      },
    });
  }
  return 'APPLIED';
}

export async function createProviderOrder(
  userId: string,
  isAdmin: boolean,
  input: CreateRazorpayOrderInput
): Promise<{
  providerOrderId: string | null;
  amount: number;
  currency: string;
  status: CreateProviderOrderStatus;
}> {
  let orderNumber = '';
  let orderAmount = 0;
  let orderCurrency = 'INR';
  const reservation = {
    reservedPaymentId: null as string | null,
    existingPayment: null as ExistingProviderPayment | null,
  };

  const reservationSession = await mongoose.startSession();
  try {
    await reservationSession.withTransaction(async () => {
      const order = await OrderModel.findById(input.orderId)
        .select('_id userId status totalAmount currency orderNumber')
        .session(reservationSession)
        .lean();
      if (!order) throw new NotFoundError('Order not found');

      if (!isAdmin && String(order.userId) !== userId) {
        throw new UnauthorizedError('Order ownership validation failed');
      }
      if (order.status !== ORDER_STATUS.PENDING_PAYMENT) {
        throw new ConflictError('Order is not awaiting payment');
      }

      // If totalAmount is zero (fully covered by coupon), auto-confirm without Razorpay
      if (order.totalAmount === 0) {
        const freeProviderOrderId = `free-${input.orderId}`;
        const existingPayment = await PaymentModel.findOne({
          orderId: order._id,
          provider: PAYMENT_PROVIDER.RAZORPAY,
        }).session(reservationSession);
        if (!existingPayment) {
          await PaymentModel.create(
            [
              {
                orderId: order._id,
                provider: PAYMENT_PROVIDER.RAZORPAY,
                amount: 0,
                currency: order.currency,
                status: PAYMENT_STATUS.CREATED,
                providerOrderId: freeProviderOrderId,
              },
            ],
            { session: reservationSession }
          );
        } else if (!existingPayment.providerOrderId) {
          existingPayment.providerOrderId = freeProviderOrderId;
          existingPayment.amount = 0;
          existingPayment.currency = order.currency;
          existingPayment.status = PAYMENT_STATUS.CREATED;
          await existingPayment.save({ session: reservationSession });
        }

        // Signal caller to use free-order path
        orderAmount = 0;
        orderCurrency = order.currency;
        orderNumber = order.orderNumber;
        reservation.existingPayment = {
          providerOrderId: null,
          amount: 0,
          currency: order.currency,
          status: 'FREE_ORDER',
        };
        return;
      }

      orderNumber = order.orderNumber;
      orderAmount = order.totalAmount;
      orderCurrency = order.currency;

      try {
        const created = await PaymentModel.create(
          [
            {
              orderId: order._id,
              provider: PAYMENT_PROVIDER.RAZORPAY,
              amount: order.totalAmount,
              currency: order.currency,
              status: PAYMENT_STATUS.PENDING_PROVIDER,
            },
          ],
          { session: reservationSession }
        );
        const payment = created[0];
        if (!payment) {
          throw new ConflictError('Payment reservation failed');
        }
        reservation.reservedPaymentId = String(payment._id);
      } catch (error) {
        if (!isDuplicateKeyError(error)) {
          throw error;
        }

        const existing = await PaymentModel.findOne({
          orderId: order._id,
          provider: PAYMENT_PROVIDER.RAZORPAY,
        })
          .select('providerOrderId amount currency status')
          .session(reservationSession)
          .lean();

        if (!existing) {
          throw new ConflictError('Payment reservation conflict');
        }
        reservation.existingPayment = {
          providerOrderId: existing.providerOrderId ?? null,
          amount: existing.amount,
          currency: existing.currency,
          status: existing.status,
        };
      }
    });
  } finally {
    reservationSession.endSession();
  }

  if (reservation.existingPayment && reservation.existingPayment.status !== 'FREE_ORDER') {
    return {
      providerOrderId: reservation.existingPayment.providerOrderId ?? null,
      amount: reservation.existingPayment.amount,
      currency: reservation.existingPayment.currency,
      status: reservation.existingPayment.status,
    };
  }

  if (reservation.existingPayment?.status === 'FREE_ORDER') {
    // Auto-confirm: apply captured payment with zero amount
    await applyCapturedPaymentForOrder({
      orderId: input.orderId,
      providerOrderId: `free-${input.orderId}`,
      providerPaymentId: `free-${input.orderId}`,
      actorId: userId,
      signatureVerified: true,
    });
    return {
      providerOrderId: null,
      amount: 0,
      currency: orderCurrency,
      status: 'FREE_ORDER',
    };
  }

  if (!reservation.reservedPaymentId) {
    throw new ConflictError('Payment reservation did not complete');
  }

  const providerOrder = (await razorpayClient.orders.create({
    amount: orderAmount,
    currency: orderCurrency,
    receipt: orderNumber,
    payment_capture: true,
  })) as RazorpayOrderResult;

  const finalizeSession = await mongoose.startSession();
  try {
    await finalizeSession.withTransaction(async () => {
      const payment = await PaymentModel.findById(reservation.reservedPaymentId).session(finalizeSession);
      if (!payment) {
        throw new NotFoundError('Reserved payment record not found');
      }
      if (payment.providerOrderId) {
        return;
      }
      if (payment.status !== PAYMENT_STATUS.PENDING_PROVIDER) {
        throw new ConflictError('Payment is not in provider reservation state');
      }

      transitionPaymentStatus(payment, PAYMENT_STATUS.CREATED);
      payment.providerOrderId = providerOrder.id;
      await payment.save({ session: finalizeSession });
    });
  } catch (error) {
    const failedPayment = await PaymentModel.findById(reservation.reservedPaymentId);
    if (failedPayment && failedPayment.status === PAYMENT_STATUS.PENDING_PROVIDER) {
      transitionPaymentStatus(failedPayment, PAYMENT_STATUS.FAILED);
      failedPayment.failedAt = new Date();
      await failedPayment.save();
    }
    throw error;
  } finally {
    finalizeSession.endSession();
  }

  await writeAuditEvent({
    eventType: 'PAYMENT_PROVIDER_ORDER_CREATED',
    actorId: userId,
    entityType: 'PAYMENT',
    entityId: providerOrder.id,
    payloadHash: hmacHex('provider_order', providerOrder.id),
    metadata: { orderId: input.orderId, amount: orderAmount },
  });

  return {
    providerOrderId: providerOrder.id,
    amount: providerOrder.amount,
    currency: providerOrder.currency,
    status: PAYMENT_STATUS.CREATED,
  };
}

function verifyCheckoutSignature(input: VerifyPaymentInput): boolean {
  const payload = `${input.razorpayOrderId}|${input.razorpayPaymentId}`;
  const expected = hmacHex(env.RAZORPAY_KEY_SECRET, payload);
  return safeEqual(expected, input.razorpaySignature);
}

async function resolveInvalidSignatureAttempt(input: {
  orderId: string;
  paymentId: string;
  providerOrderId: string;
  providerPaymentId: string;
  actorId: string;
}): Promise<InvalidSignatureResolution> {
  let resolution: InvalidSignatureResolution | null = null;
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findById(input.orderId).session(session);
      const payment = await PaymentModel.findById(input.paymentId).session(session);
      if (!order || !payment) {
        throw new NotFoundError('Order/payment missing');
      }

      if (!amountsMatch(order.totalAmount, payment.amount)) {
        throw new ConflictError('Payment amount mismatch');
      }
      if (payment.providerOrderId !== input.providerOrderId) {
        throw new ConflictError('Provider order mismatch');
      }
      if (payment.providerPaymentId && payment.providerPaymentId !== input.providerPaymentId) {
        if (isSettledPaymentStatus(payment.status)) {
          if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
            throw new ConflictError(
              'Payment captured without inventory-backed order transition'
            );
          }
          resolution = {
            orderId: String(order._id),
            status: order.status,
            paymentAlreadySettled: true,
          };
          return;
        }
        throw new ConflictError('Provider payment mismatch');
      }

      if (isSettledPaymentStatus(payment.status)) {
        if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
          throw new ConflictError(
            'Payment captured without inventory-backed order transition'
          );
        }
        resolution = {
          orderId: String(order._id),
          status: order.status,
          paymentAlreadySettled: true,
        };
        return;
      }

      if (payment.status !== PAYMENT_STATUS.FAILED) {
        transitionPaymentStatus(payment, PAYMENT_STATUS.FAILED);
        payment.failedAt = new Date();
        await payment.save({ session });
      }

      let orderStatusChanged = false;
      const previousOrderStatus = order.status;
      if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
        transitionOrderStatus(order, ORDER_STATUS.PAYMENT_FAILED);
        orderStatusChanged = true;
        await order.save({ session });
      }

      if (orderStatusChanged) {
        await writeOrderStatusHistory({
          orderId: String(order._id),
          fromStatus: previousOrderStatus,
          toStatus: order.status,
          triggeredBy: input.actorId,
          trigger: 'PAYMENT_SIGNATURE_INVALID',
          session,
        });
      }

      resolution = {
        orderId: String(order._id),
        status: order.status,
        paymentAlreadySettled: false,
      };
    });
  } finally {
    session.endSession();
  }

  if (!resolution) {
    throw new ConflictError('Unable to resolve invalid payment signature');
  }

  return resolution;
}

export async function verifyAndCapturePayment(
  userId: string,
  isAdmin: boolean,
  input: VerifyPaymentInput
): Promise<{ orderId: string; status: OrderStatusValue }> {
  const order = await OrderModel.findById(input.orderId);
  if (!order) throw new NotFoundError('Order not found');

  if (!isAdmin && String(order.userId) !== userId) {
    throw new UnauthorizedError('Order ownership validation failed');
  }

  if (order.totalAmount === 0 && order.status === ORDER_STATUS.CONFIRMED) {
    return { orderId: String(order._id), status: order.status };
  }

  const payment = await PaymentModel.findOne({
    orderId: order._id,
    providerOrderId: input.razorpayOrderId,
  });
  if (!payment) throw new NotFoundError('Payment record not found');

  if (payment.status === PAYMENT_STATUS.CAPTURED) {
    if (order.status === ORDER_STATUS.PENDING_PAYMENT) {
      throw new ConflictError(
        'Payment captured without inventory-backed order transition'
      );
    }
    return { orderId: String(order._id), status: order.status };
  }
  if (isSettledPaymentStatus(payment.status)) {
    return { orderId: String(order._id), status: order.status };
  }

  if (!amountsMatch(order.totalAmount, payment.amount)) {
    throw new ConflictError('Payment amount mismatch');
  }

  if (payment.providerOrderId !== input.razorpayOrderId) {
    throw new ConflictError('Provider order mismatch');
  }

  if (
    payment.providerPaymentId &&
    payment.providerPaymentId !== input.razorpayPaymentId
  ) {
    throw new ConflictError('Provider payment mismatch');
  }

  if (!verifyCheckoutSignature(input)) {
    const resolution = await resolveInvalidSignatureAttempt({
      orderId: String(order._id),
      paymentId: String(payment._id),
      providerOrderId: input.razorpayOrderId,
      providerPaymentId: input.razorpayPaymentId,
      actorId: userId,
    });
    if (resolution.paymentAlreadySettled) {
      return { orderId: resolution.orderId, status: resolution.status };
    }
    throw new UnauthorizedError('Invalid Razorpay payment signature');
  }
  const captureResult = await applyCapturedPaymentForOrder({
    orderId: String(order._id),
    providerOrderId: input.razorpayOrderId,
    providerPaymentId: input.razorpayPaymentId,
    actorId: userId,
    signatureVerified: true,
  });
  if (captureResult === 'STOCK_CONFLICT') {
    throw new ConflictError('Payment captured but inventory unavailable; payment marked failed');
  }

  const updatedOrder = await OrderModel.findById(order._id).select('_id status').lean();
  if (!updatedOrder) throw new NotFoundError('Order not found after capture');
  return { orderId: String(updatedOrder._id), status: updatedOrder.status };
}
