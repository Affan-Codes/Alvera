import mongoose, { type ClientSession } from 'mongoose';
import { razorpayClient } from '../config/razorpay.js';
import { ORDER_ALLOWED_TRANSITIONS, ORDER_STATUS } from '../constants/order.constants.js';
import { PAYMENT_ALLOWED_TRANSITIONS, PAYMENT_STATUS } from '../constants/payment.constants.js';
import { REFUND_ALLOWED_TRANSITIONS, REFUND_STATUS } from '../constants/refund.constants.js';
import { InventoryModel } from '../models/inventory.model.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { PaymentModel } from '../models/payment.model.js';
import { RefundModel } from '../models/refund.model.js';
import type { CreateRefundInput } from '../validators/refund.validator.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { hmacHex } from '../utils/crypto.js';
import type { OrderStatus } from '../constants/order.constants.js';
import type { PaymentStatus } from '../constants/payment.constants.js';
import type { RefundStatus } from '../constants/refund.constants.js';
import { writeOrderStatusHistory } from './orderStatusHistory.service.js';

interface RazorpayRefundResult {
  id: string;
  status: string;
}

interface CreateRefundForOrderOptions {
  session?: ClientSession;
  initiatedBy?: string;
}

function isDuplicateKeyError(error: unknown): error is { code?: number } {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: number }).code === 11000
  );
}

function transitionRefundStatus(
  refund: { status: RefundStatus },
  target: RefundStatus
): void {
  assertTransition(refund.status, target, REFUND_ALLOWED_TRANSITIONS, 'refund');
  refund.status = target;
}

function transitionPaymentStatus(
  payment: { status: PaymentStatus },
  target: PaymentStatus
): void {
  assertTransition(payment.status, target, PAYMENT_ALLOWED_TRANSITIONS, 'payment');
  payment.status = target;
}

function transitionOrderStatus(
  order: { status: OrderStatus },
  target: OrderStatus
): void {
  assertTransition(order.status, target, ORDER_ALLOWED_TRANSITIONS, 'order');
  order.status = target;
}

function computeRefundAmount(paymentAmount: number, refundedAmount: number): number {
  if (refundedAmount < 0 || refundedAmount > paymentAmount) {
    throw new ConflictError('Refunded amount state is invalid');
  }
  const refundAmount = paymentAmount - refundedAmount;
  if (refundAmount <= 0) {
    throw new ConflictError('Refund amount exceeds captured amount');
  }
  return refundAmount;
}

async function incrementInventoryWithVersion(
  variantId: unknown,
  delta: number,
  session: ClientSession
): Promise<void> {
  const inventory = await InventoryModel.findOne({ variantId })
    .session(session)
    .select('_id version')
    .lean();
  if (!inventory) {
    throw new NotFoundError('Inventory record not found for restock');
  }

  const updateResult = await InventoryModel.updateOne(
    { _id: inventory._id, version: inventory.version },
    { $inc: { stock: delta, version: 1 } },
    { session }
  );

  if (updateResult.modifiedCount !== 1) {
    throw new ConflictError('Inventory version conflict during restock');
  }
}

async function finalizeRefundCompletion(
  refundId: string,
  providerRefundId: string,
  processedAt: Date
): Promise<{ refundId: string; status: string; applied: boolean }> {
  const session = await mongoose.startSession();
  let applied = false;
  try {
    await session.withTransaction(async () => {
      const txRefund = await RefundModel.findById(refundId).session(session);
      if (!txRefund) throw new NotFoundError('Refund not found');

      const txPayment = await PaymentModel.findById(txRefund.paymentId).session(session);
      if (!txPayment) throw new NotFoundError('Payment not found for refund');

      const txOrder = await OrderModel.findById(txRefund.orderId).session(session);
      if (!txOrder) throw new NotFoundError('Order not found for refund');

      if (txRefund.providerRefundId && txRefund.providerRefundId !== providerRefundId) {
        throw new ConflictError('Provider refund id mismatch');
      }

      if (txRefund.status === REFUND_STATUS.FAILED) {
        throw new ConflictError('Cannot complete a failed refund');
      }

      if (txRefund.status === REFUND_STATUS.COMPLETED) {
        return;
      }

      if (txRefund.status !== REFUND_STATUS.INITIATED) {
        throw new ConflictError('Refund is not in initiated state');
      }

      if (txPayment.status === PAYMENT_STATUS.CAPTURED) {
        transitionPaymentStatus(txPayment, PAYMENT_STATUS.REFUND_PENDING);
        await txPayment.save({ session });
      } else if (
        txPayment.status !== PAYMENT_STATUS.REFUND_PENDING &&
        txPayment.status !== PAYMENT_STATUS.REFUNDED
      ) {
        throw new ConflictError('Payment is not eligible for refund completion');
      }

      if (
        txOrder.status !== ORDER_STATUS.REFUND_INITIATED &&
        txOrder.status !== ORDER_STATUS.REFUND_COMPLETED
      ) {
        const previousStatus = txOrder.status;
        transitionOrderStatus(txOrder, ORDER_STATUS.REFUND_INITIATED);
        await txOrder.save({ session });
        await writeOrderStatusHistory({
          orderId: String(txOrder._id),
          fromStatus: previousStatus,
          toStatus: txOrder.status,
          triggeredBy: String(txRefund.initiatedBy),
          trigger: 'REFUND_INITIATED',
          session,
        });
      }

      transitionRefundStatus(txRefund, REFUND_STATUS.COMPLETED);
      txRefund.providerRefundId = providerRefundId;
      txRefund.processedAt = processedAt;
      await txRefund.save({ session });

      const paymentIncrementResult = await PaymentModel.updateOne(
        {
          _id: txPayment._id,
          refundedAmount: { $lte: txPayment.amount - txRefund.amount },
        },
        { $inc: { refundedAmount: txRefund.amount } },
        { session }
      );
      if (paymentIncrementResult.modifiedCount !== 1) {
        throw new ConflictError('Refund amount exceeds captured amount');
      }

      const updatedPayment = await PaymentModel.findById(txPayment._id).session(session);
      if (!updatedPayment) {
        throw new NotFoundError('Payment missing during refund completion');
      }

      if (updatedPayment.refundedAmount > updatedPayment.amount) {
        throw new ConflictError('Refunded amount exceeds captured amount');
      }

      if (
        updatedPayment.refundedAmount >= updatedPayment.amount &&
        updatedPayment.status !== PAYMENT_STATUS.REFUNDED
      ) {
        if (updatedPayment.status === PAYMENT_STATUS.CAPTURED) {
          transitionPaymentStatus(updatedPayment, PAYMENT_STATUS.REFUND_PENDING);
        }
        transitionPaymentStatus(updatedPayment, PAYMENT_STATUS.REFUNDED);
        await updatedPayment.save({ session });
      }

      if (txOrder.status !== ORDER_STATUS.REFUND_COMPLETED) {
        const previousStatus = txOrder.status;
        transitionOrderStatus(txOrder, ORDER_STATUS.REFUND_COMPLETED);
        await txOrder.save({ session });
        await writeOrderStatusHistory({
          orderId: String(txOrder._id),
          fromStatus: previousStatus,
          toStatus: txOrder.status,
          triggeredBy: String(txRefund.initiatedBy),
          trigger: 'REFUND_COMPLETED',
          session,
        });
      }

      if (!txRefund.restocked) {
        const items = await OrderItemModel.find({ orderId: txOrder._id }).session(session);
        for (const item of items) {
          await incrementInventoryWithVersion(item.variantId, item.quantity, session);
        }
        txRefund.restocked = true;
        await txRefund.save({ session });
      }

      applied = true;
    });
  } finally {
    session.endSession();
  }

  return { refundId, status: REFUND_STATUS.COMPLETED, applied };
}

export async function createRefundForOrder(
  orderId: string,
  reason = 'Shipment returned',
  options: CreateRefundForOrderOptions = {}
): Promise<{ refundId: string; status: string }> {
  const { session, initiatedBy } = options;
  const orderQuery = OrderModel.findById(orderId).select('_id userId status');
  const order = session ? await orderQuery.session(session).lean() : await orderQuery.lean();
  if (!order) throw new NotFoundError('Order not found');

  if (
    order.status !== ORDER_STATUS.CONFIRMED &&
    order.status !== ORDER_STATUS.PROCESSING &&
    order.status !== ORDER_STATUS.SHIPPED &&
    order.status !== ORDER_STATUS.DELIVERED &&
    order.status !== ORDER_STATUS.REFUND_INITIATED &&
    order.status !== ORDER_STATUS.REFUND_COMPLETED
  ) {
    throw new ConflictError('Order is not eligible for refund');
  }

  const paymentQuery = PaymentModel.findOne({ orderId: order._id });
  const payment = session ? await paymentQuery.session(session) : await paymentQuery;
  if (!payment) throw new NotFoundError('Payment not found for order');

  const existingQuery = RefundModel.findOne({ orderId: order._id, paymentId: payment._id }).select(
    '_id status'
  );
  const existing = session ? await existingQuery.session(session).lean() : await existingQuery.lean();
  if (existing) {
    return { refundId: String(existing._id), status: existing.status };
  }

  if (payment.status !== PAYMENT_STATUS.CAPTURED) {
    throw new ConflictError('Only captured payments can be refunded');
  }
  if (!payment.providerPaymentId) {
    throw new ValidationError('Payment provider id is missing');
  }

  const refundAmount = computeRefundAmount(payment.amount, payment.refundedAmount ?? 0);
  const refundCreateInput = {
    orderId: order._id,
    paymentId: payment._id,
    amount: refundAmount,
    reason,
    initiatedBy: initiatedBy ?? String(order.userId),
    status: REFUND_STATUS.INITIATED,
  };

  try {
    const created = session
      ? await RefundModel.create([refundCreateInput], { session })
      : await RefundModel.create(refundCreateInput);
    const refundDoc = Array.isArray(created) ? created[0] : created;
    if (!refundDoc) {
      throw new ConflictError('Refund creation failed');
    }
    return { refundId: String(refundDoc._id), status: refundDoc.status };
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    const canonicalQuery = RefundModel.findOne({ orderId: order._id, paymentId: payment._id }).select(
      '_id status'
    );
    const canonical = session
      ? await canonicalQuery.session(session).lean()
      : await canonicalQuery.lean();
    if (!canonical) {
      throw new ConflictError('Refund already exists for this order');
    }
    return { refundId: String(canonical._id), status: canonical.status };
  }
}

export async function createFullRefund(
  adminUserId: string,
  orderId: string,
  input: CreateRefundInput
): Promise<{ refundId: string; status: string }> {
  const initiated = await createRefundForOrder(orderId, input.reason, {
    initiatedBy: adminUserId,
  });
  if (initiated.status !== REFUND_STATUS.INITIATED) {
    return initiated;
  }

  const refund = await RefundModel.findById(initiated.refundId);
  if (!refund) throw new NotFoundError('Refund not found');

  const payment = await PaymentModel.findById(refund.paymentId);
  if (!payment) throw new NotFoundError('Payment not found for refund');
  if (!payment.providerPaymentId) {
    throw new ValidationError('Payment provider id is missing');
  }

  let providerRefundId = refund.providerRefundId;
  if (!providerRefundId) {
    let providerRefund: RazorpayRefundResult;
    try {
        providerRefund = (await razorpayClient.payments.refund(
          payment.providerPaymentId,
          {
            amount: refund.amount,
            speed: 'normal',
            notes: {
              orderId: String(refund.orderId),
              reason: input.reason,
            },
        }
      )) as RazorpayRefundResult;
    } catch (error) {
      const latestRefund = await RefundModel.findById(refund._id);
      if (latestRefund && latestRefund.status === REFUND_STATUS.INITIATED) {
        transitionRefundStatus(latestRefund, REFUND_STATUS.FAILED);
        await latestRefund.save();
      }
      throw error;
    }

    providerRefundId = providerRefund.id;
    const latestRefund = await RefundModel.findById(refund._id);
    if (!latestRefund) throw new NotFoundError('Refund not found');
    if (!latestRefund.providerRefundId) {
      latestRefund.providerRefundId = providerRefundId;
      await latestRefund.save();
    } else if (latestRefund.providerRefundId !== providerRefundId) {
      throw new ConflictError('Provider refund id mismatch');
    }
  }

  const completion = await finalizeRefundCompletion(
    String(refund._id),
    providerRefundId,
    new Date()
  );

  if (completion.applied) {
    await writeAuditEvent({
      eventType: 'REFUND_COMPLETED',
      actorId: adminUserId,
      entityType: 'REFUND',
      entityId: completion.refundId,
      payloadHash: hmacHex('refund', providerRefundId),
      metadata: { orderId, amount: refund.amount },
    });
  }

  return { refundId: completion.refundId, status: completion.status };
}

export async function finalizeRefundFromWebhook(
  providerRefundId: string
): Promise<{ refundId: string; status: string } | null> {
  const refund = await RefundModel.findOne({ providerRefundId })
    .select('_id status')
    .lean();
  if (!refund) {
    return null;
  }
  if (refund.status === REFUND_STATUS.COMPLETED) {
    return { refundId: String(refund._id), status: refund.status };
  }

  const completion = await finalizeRefundCompletion(
    String(refund._id),
    providerRefundId,
    new Date()
  );

  return { refundId: completion.refundId, status: completion.status };
}
