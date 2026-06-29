import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ORDER_ALLOWED_TRANSITIONS, ORDER_STATUS } from '../constants/order.constants.js';
import {
  PAYMENT_ALLOWED_TRANSITIONS,
  PAYMENT_STATUS,
} from '../constants/payment.constants.js';
import { REFUND_STATUS } from '../constants/refund.constants.js';
import { PaymentModel } from '../models/payment.model.js';
import { OrderModel } from '../models/order.model.js';
import { WebhookEventModel } from '../models/webhookEvent.model.js';
import { hashString, hmacHex, safeEqual } from '../utils/crypto.js';
import { ConflictError, UnauthorizedError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { applyShipmentStatusFromWebhook } from './shipment.service.js';
import { applyCapturedPaymentForOrder } from './payment.service.js';
import { finalizeRefundFromWebhook } from './refund.service.js';
import { writeOrderStatusHistory } from './orderStatusHistory.service.js';

type WebhookProvider = 'RAZORPAY' | 'SHIPROCKET';
type PaymentStatusValue = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

interface StoredWebhookEvent {
  _id: unknown;
  provider: WebhookProvider;
  eventId: string;
  eventType: string;
  payloadHash: string;
  rawBody: string;
  payload: Record<string, unknown>;
}

interface NormalizedShiprocketWebhook {
  eventId: string;
  eventType: string;
  status?: string;
  orderReference?: string;
  providerOrderId?: string;
  providerShipmentId?: string;
  awbCode?: string;
  trackingUrl?: string;
  createdAt?: string;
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

function verifySignature(payload: string, signature: string, secret: string): boolean {
  const expected = hmacHex(secret, payload);
  return safeEqual(expected, signature);
}

function isWithinReplayWindow(epochSeconds: number | undefined): boolean {
  if (!epochSeconds) return true;
  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - epochSeconds);
  return ageSeconds <= env.WEBHOOK_MAX_AGE_SECONDS;
}

function isSettledPaymentStatus(status: PaymentStatusValue): boolean {
  return (
    status === PAYMENT_STATUS.CAPTURED ||
    status === PAYMENT_STATUS.REFUND_PENDING ||
    status === PAYMENT_STATUS.REFUNDED
  );
}

function toStoredPayload(payload: unknown): Record<string, unknown> {
  if (typeof payload !== 'object' || payload === null) {
    return {};
  }

  return payload as Record<string, unknown>;
}

async function reserveWebhookEvent(
  provider: WebhookProvider,
  eventId: string,
  eventType: string,
  payloadHash: string,
  rawBody: string,
  payload: Record<string, unknown>
): Promise<{ eventRecordId: string; duplicate: boolean }> {
  try {
    const created = await WebhookEventModel.create({
      provider,
      eventId,
      eventType,
      payloadHash,
      rawBody,
      payload,
      signatureVerified: true,
      status: 'PROCESSING',
    });
    return { eventRecordId: String(created._id), duplicate: false };
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    const existing = await WebhookEventModel.findOne({ provider, eventId })
      .select('_id')
      .lean();
    return {
      eventRecordId: existing ? String(existing._id) : `${provider}:${eventId}`,
      duplicate: true,
    };
  }
}

function readNestedString(root: unknown, path: readonly string[]): string | undefined {
  let current: unknown = root;
  for (const segment of path) {
    if (typeof current !== 'object' || current === null) return undefined;
    const next = (current as Record<string, unknown>)[segment];
    current = next;
  }
  return typeof current === 'string' ? current : undefined;
}

function readNestedNumber(root: unknown, path: readonly string[]): number | undefined {
  let current: unknown = root;
  for (const segment of path) {
    if (typeof current !== 'object' || current === null) return undefined;
    current = (current as Record<string, unknown>)[segment];
  }

  return typeof current === 'number' ? current : undefined;
}

function readFirstString(
  root: unknown,
  paths: ReadonlyArray<readonly string[]>
): string | undefined {
  for (const path of paths) {
    const value = readNestedString(root, path);
    if (value) {
      return value;
    }
  }

  return undefined;
}

function readFirstStringOrNumber(
  root: unknown,
  paths: ReadonlyArray<readonly string[]>
): string | undefined {
  for (const path of paths) {
    let current: unknown = root;
    let validPath = true;
    for (const segment of path) {
      if (typeof current !== 'object' || current === null) {
        validPath = false;
        break;
      }
      current = (current as Record<string, unknown>)[segment];
    }

    if (!validPath) {
      continue;
    }

    if (typeof current === 'string' && current.trim()) {
      return current.trim();
    }

    if (typeof current === 'number' && Number.isFinite(current)) {
      return String(current);
    }
  }

  return undefined;
}

function verifyShiprocketWebhookAuthentication(
  rawBody: string,
  signature: string | undefined,
  apiKey: string | undefined
): boolean {
  if (
    apiKey &&
    env.SHIPROCKET_WEBHOOK_API_KEY &&
    safeEqual(apiKey, env.SHIPROCKET_WEBHOOK_API_KEY)
  ) {
    return true;
  }

  if (
    signature &&
    env.SHIPROCKET_WEBHOOK_SECRET &&
    verifySignature(rawBody, signature, env.SHIPROCKET_WEBHOOK_SECRET)
  ) {
    return true;
  }

  return false;
}

function normalizeShiprocketWebhookPayload(
  payload: Record<string, unknown>,
  payloadHash: string
): NormalizedShiprocketWebhook {
  const status = readFirstString(payload, [
    ['status'],
    ['current_status'],
    ['shipment_status'],
  ]);
  const eventId =
    readFirstStringOrNumber(payload, [['event_id'], ['eventId']]) ?? payloadHash;
  const eventType =
    readFirstString(payload, [['event_type'], ['eventType']]) ??
    (status ? 'SHIPROCKET_STATUS_UPDATE' : 'SHIPROCKET_WEBHOOK');
  const orderReference = readFirstStringOrNumber(payload, [
    ['order_id'],
    ['orderId'],
    ['channel_order_id'],
  ]);
  const providerOrderId = readFirstStringOrNumber(payload, [
    ['sr_order_id'],
    ['provider_order_id'],
  ]);
  const providerShipmentId = readFirstStringOrNumber(payload, [
    ['shipment_id'],
    ['shipmentId'],
    ['sr_shipment_id'],
  ]);
  const awbCode = readFirstString(payload, [['awb_code'], ['awb']]);
  const trackingUrl = readFirstString(payload, [['tracking_url'], ['track_url']]);
  const createdAt = readFirstString(payload, [['created_at']]);

  return {
    eventId,
    eventType,
    ...(status ? { status } : {}),
    ...(orderReference ? { orderReference } : {}),
    ...(providerOrderId ? { providerOrderId } : {}),
    ...(providerShipmentId ? { providerShipmentId } : {}),
    ...(awbCode ? { awbCode } : {}),
    ...(trackingUrl ? { trackingUrl } : {}),
    ...(createdAt ? { createdAt } : {}),
  };
}

async function markWebhookSuccess(recordId: string): Promise<void> {
  await WebhookEventModel.findByIdAndUpdate(recordId, {
    $set: {
      status: 'PROCESSED',
      processedAt: new Date(),
      error: null,
      nextRetryAt: null,
    },
  });
}

async function markWebhookFailure(recordId: string, message: string): Promise<void> {
  const row = await WebhookEventModel.findById(recordId);
  if (!row) return;
  row.retryCount += 1;
  row.error = message;
  row.status = row.retryCount >= 3 ? 'DEAD_LETTER' : 'FAILED';
  row.nextRetryAt =
    row.retryCount >= 3 ? null : new Date(Date.now() + 2 * 60 * 1000);
  await row.save();
}

async function processRazorpayPaymentFailed(orderProviderId: string): Promise<void> {
  const payment = await PaymentModel.findOne({ providerOrderId: orderProviderId })
    .select('_id orderId status')
    .lean();
  if (!payment) {
    return;
  }

  if (
    payment.status === PAYMENT_STATUS.FAILED ||
    isSettledPaymentStatus(payment.status as PaymentStatusValue)
  ) {
    return;
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const txPayment = await PaymentModel.findById(payment._id).session(session);
      const txOrder = await OrderModel.findById(payment.orderId).session(session);
      if (!txPayment || !txOrder) {
        return;
      }

      if (
        txPayment.status === PAYMENT_STATUS.FAILED ||
        isSettledPaymentStatus(txPayment.status)
      ) {
        return;
      }

      transitionPaymentStatus(txPayment, PAYMENT_STATUS.FAILED);
      txPayment.failedAt = new Date();
      await txPayment.save({ session });

      if (txOrder.status === ORDER_STATUS.PENDING_PAYMENT) {
        const previousStatus = txOrder.status;
        transitionOrderStatus(txOrder, ORDER_STATUS.PAYMENT_FAILED);
        await txOrder.save({ session });
        await writeOrderStatusHistory({
          orderId: String(txOrder._id),
          fromStatus: previousStatus,
          toStatus: txOrder.status,
          triggeredBy: 'system',
          trigger: 'WEBHOOK_PAYMENT_FAILED',
          session,
        });
      }
    });
  } finally {
    session.endSession();
  }
}

async function processRazorpayWebhookEvent(event: StoredWebhookEvent): Promise<void> {
  const payload = event.payload;

  if (event.eventType === 'payment.captured') {
    const paymentId = readNestedString(payload, ['payload', 'payment', 'entity', 'id']);
    const orderProviderId = readNestedString(payload, [
      'payload',
      'payment',
      'entity',
      'order_id',
    ]);
    const webhookAmount = readNestedNumber(payload, ['payload', 'payment', 'entity', 'amount']);

    if (paymentId && orderProviderId) {
      const payment = await PaymentModel.findOne({ providerOrderId: orderProviderId })
        .select('orderId amount')
        .lean();

      if (payment) {
        if (webhookAmount !== undefined && webhookAmount !== payment.amount) {
          throw new ConflictError('Webhook payment amount mismatch');
        }

        await applyCapturedPaymentForOrder({
          orderId: String(payment.orderId),
          providerOrderId: orderProviderId,
          providerPaymentId: paymentId,
          actorId: 'system',
          signatureVerified: true,
        });
      }
    }

    return;
  }

  if (event.eventType === 'payment.failed') {
    const orderProviderId = readNestedString(payload, [
      'payload',
      'payment',
      'entity',
      'order_id',
    ]);

    if (orderProviderId) {
      await processRazorpayPaymentFailed(orderProviderId);
    }

    return;
  }

  if (event.eventType === 'refund.processed') {
    const providerRefundId = readNestedString(payload, ['payload', 'refund', 'entity', 'id']);
    if (!providerRefundId) {
      return;
    }

    try {
      const finalized = await finalizeRefundFromWebhook(providerRefundId);
      if (!finalized) {
        logger.warn('Refund webhook has no matching local record', {
          providerRefundId,
          eventType: event.eventType,
        });
      } else if (finalized.status !== REFUND_STATUS.COMPLETED) {
        logger.warn('Refund webhook transition ignored', {
          refundId: finalized.refundId,
          providerRefundId,
          status: finalized.status,
          eventType: event.eventType,
        });
      }
    } catch (error) {
      if (!(error instanceof ConflictError)) {
        throw error;
      }
      logger.warn('Refund webhook transition rejected', {
        providerRefundId,
        eventType: event.eventType,
        reason: error.message,
      });
    }
  }
}

async function processShiprocketWebhookEvent(event: StoredWebhookEvent): Promise<void> {
  const normalized = normalizeShiprocketWebhookPayload(event.payload, event.payloadHash);

  if (!normalized.orderReference && !normalized.providerShipmentId && !normalized.providerOrderId) {
    throw new ConflictError('Malformed Shiprocket webhook payload');
  }

  await applyShipmentStatusFromWebhook(
    normalized.orderReference ?? '',
    normalized.providerShipmentId,
    normalized.status,
    event.payloadHash,
    {
      ...(normalized.providerOrderId ? { providerOrderId: normalized.providerOrderId } : {}),
      ...(normalized.awbCode ? { awbCode: normalized.awbCode } : {}),
      ...(normalized.trackingUrl ? { trackingUrl: normalized.trackingUrl } : {}),
    }
  );
}

async function processWebhookEventRecord(event: StoredWebhookEvent): Promise<void> {
  try {
    if (event.provider === 'RAZORPAY') {
      await processRazorpayWebhookEvent(event);
      await markWebhookSuccess(String(event._id));
      await writeAuditEvent({
        eventType: 'WEBHOOK_RAZORPAY_PROCESSED',
        actorId: 'system',
        entityType: 'WEBHOOK',
        entityId: event.eventId,
        payloadHash: event.payloadHash,
        metadata: { eventType: event.eventType },
      });
      return;
    }

    await processShiprocketWebhookEvent(event);
    await markWebhookSuccess(String(event._id));
    await writeAuditEvent({
      eventType: 'WEBHOOK_SHIPROCKET_PROCESSED',
      actorId: 'system',
      entityType: 'WEBHOOK',
      entityId: event.eventId,
      payloadHash: event.payloadHash,
      metadata: { eventType: event.eventType },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    await markWebhookFailure(String(event._id), message);
    throw error;
  }
}

export async function handleRazorpayWebhook(
  rawBody: string,
  signature: string | undefined,
  payload: Record<string, unknown>
): Promise<void> {
  if (!signature) throw new UnauthorizedError('Missing Razorpay webhook signature');
  if (!verifySignature(rawBody, signature, env.RAZORPAY_WEBHOOK_SECRET)) {
    throw new UnauthorizedError('Invalid Razorpay webhook signature');
  }

  const eventId = typeof payload.id === 'string' ? payload.id : '';
  const eventType = typeof payload.event === 'string' ? payload.event : '';
  const createdAt =
    typeof payload.created_at === 'number' ? payload.created_at : undefined;

  if (!eventId || !eventType) throw new ConflictError('Malformed Razorpay webhook payload');
  if (!isWithinReplayWindow(createdAt)) throw new UnauthorizedError('Webhook replay window exceeded');

  const payloadHash = hashString(rawBody);
  const reservation = await reserveWebhookEvent(
    'RAZORPAY',
    eventId,
    eventType,
    payloadHash,
    rawBody,
    payload
  );
  if (reservation.duplicate) return;

  await processWebhookEventRecord({
    _id: reservation.eventRecordId,
    provider: 'RAZORPAY',
    eventId,
    eventType,
    payloadHash,
    rawBody,
    payload,
  });
}

export async function handleShiprocketWebhook(
  rawBody: string,
  signature: string | undefined,
  apiKey: string | undefined,
  payload: Record<string, unknown>
): Promise<void> {
  if (!signature && !apiKey) {
    throw new UnauthorizedError('Missing Shiprocket webhook authentication');
  }
  if (!verifyShiprocketWebhookAuthentication(rawBody, signature, apiKey)) {
    throw new UnauthorizedError('Invalid Shiprocket webhook authentication');
  }

  const payloadHash = hashString(rawBody);
  const normalized = normalizeShiprocketWebhookPayload(payload, payloadHash);
  const eventId = normalized.eventId;
  const eventType = normalized.eventType;
  const createdAtRaw = normalized.createdAt;
  if (createdAtRaw) {
    const parsed = Date.parse(createdAtRaw);
    if (!Number.isNaN(parsed)) {
      const epochSeconds = Math.floor(parsed / 1000);
      if (!isWithinReplayWindow(epochSeconds)) {
        throw new UnauthorizedError('Shiprocket webhook replay window exceeded');
      }
    }
  }
  const reservation = await reserveWebhookEvent(
    'SHIPROCKET',
    eventId,
    eventType,
    payloadHash,
    rawBody,
    payload
  );
  if (reservation.duplicate) return;

  await processWebhookEventRecord({
    _id: reservation.eventRecordId,
    provider: 'SHIPROCKET',
    eventId,
    eventType,
    payloadHash,
    rawBody,
    payload,
  });
}

export async function retryFailedWebhookEvents(): Promise<number> {
  const events = await WebhookEventModel.find({
    status: 'FAILED',
    nextRetryAt: { $lte: new Date() },
  })
    .sort({ createdAt: 1 })
    .limit(20)
    .lean();

  let replayedCount = 0;
  for (const event of events) {
    const claimed = await WebhookEventModel.findOneAndUpdate(
      {
        _id: event._id,
        status: 'FAILED',
        nextRetryAt: { $lte: new Date() },
      },
      {
        $set: {
          status: 'PROCESSING',
          error: null,
          nextRetryAt: null,
        },
      },
      { new: true }
    ).lean();

    if (!claimed) {
      continue;
    }

    if (!claimed.rawBody || typeof claimed.payload !== 'object' || claimed.payload === null) {
      await markWebhookFailure(
        String(claimed._id),
        'Stored webhook payload unavailable for replay'
      );
      continue;
    }

    replayedCount += 1;

    try {
      await processWebhookEventRecord({
        _id: claimed._id,
        provider: claimed.provider as WebhookProvider,
        eventId: claimed.eventId,
        eventType: claimed.eventType,
        payloadHash: claimed.payloadHash,
        rawBody: claimed.rawBody,
        payload: toStoredPayload(claimed.payload),
      });
    } catch (error) {
      logger.warn('Webhook replay failed', {
        eventId: claimed.eventId,
        provider: claimed.provider,
        eventType: claimed.eventType,
        reason: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return replayedCount;
}
