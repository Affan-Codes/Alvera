import mongoose, { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { PAYMENT_STATUS } from '../src/constants/payment.constants.js';
import { PaymentModel } from '../src/models/payment.model.js';
import { WebhookEventModel } from '../src/models/webhookEvent.model.js';
import * as auditService from '../src/services/audit.service.js';
import * as paymentService from '../src/services/payment.service.js';
import * as shipmentService from '../src/services/shipment.service.js';
import {
  handleRazorpayWebhook,
  handleShiprocketWebhook,
  retryFailedWebhookEvents,
} from '../src/services/webhook.service.js';
import { hmacHex } from '../src/utils/crypto.js';

function mockLeanQuery<T>(value: T) {
  return {
    select: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(value),
  } as never;
}

describe('webhook service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ignores payment.failed webhooks for already captured payments', async () => {
    const eventRecordId = new Types.ObjectId();
    const payload = {
      id: 'evt_payment_failed_1',
      event: 'payment.failed',
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: {
            order_id: 'order_rzp',
          },
        },
      },
    } satisfies Record<string, unknown>;
    const rawBody = JSON.stringify(payload);
    const signature = hmacHex(env.RAZORPAY_WEBHOOK_SECRET, rawBody);

    vi.spyOn(WebhookEventModel, 'create').mockResolvedValue({ _id: eventRecordId } as never);
    vi.spyOn(WebhookEventModel, 'findByIdAndUpdate').mockResolvedValue(null as never);
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);
    vi.spyOn(PaymentModel, 'findOne').mockReturnValue(
      mockLeanQuery({
        _id: new Types.ObjectId(),
        orderId: new Types.ObjectId(),
        status: PAYMENT_STATUS.CAPTURED,
      })
    );
    const startSessionSpy = vi.spyOn(mongoose, 'startSession');

    await handleRazorpayWebhook(rawBody, signature, payload);

    expect(WebhookEventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'RAZORPAY',
        eventId: 'evt_payment_failed_1',
        eventType: 'payment.failed',
        rawBody,
        payload,
      })
    );
    expect(startSessionSpy).not.toHaveBeenCalled();
    expect(WebhookEventModel.findByIdAndUpdate).toHaveBeenCalledWith(
      String(eventRecordId),
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'PROCESSED' }),
      })
    );
  });

  it('replays stored failed webhook events through the existing processors', async () => {
    const eventRecordId = new Types.ObjectId();
    const orderId = new Types.ObjectId();
    const failedEvent = {
      _id: eventRecordId,
      provider: 'RAZORPAY',
      eventId: 'evt_payment_captured_1',
      eventType: 'payment.captured',
      payloadHash: 'hash-1',
      rawBody: '{"event":"payment.captured"}',
      payload: {
        payload: {
          payment: {
            entity: {
              id: 'pay_rzp',
              order_id: 'order_rzp',
            },
          },
        },
      },
    };

    vi.spyOn(WebhookEventModel, 'find').mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      lean: vi.fn().mockResolvedValue([failedEvent]),
    } as never);
    vi.spyOn(WebhookEventModel, 'findOneAndUpdate').mockReturnValue({
      lean: vi.fn().mockResolvedValue(failedEvent),
    } as never);
    vi.spyOn(WebhookEventModel, 'findByIdAndUpdate').mockResolvedValue(null as never);
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);
    vi.spyOn(PaymentModel, 'findOne').mockReturnValue(
      mockLeanQuery({
        orderId,
        amount: 1000,
      })
    );
    const captureSpy = vi
      .spyOn(paymentService, 'applyCapturedPaymentForOrder')
      .mockResolvedValue('APPLIED');

    const result = await retryFailedWebhookEvents();

    expect(result).toBe(1);
    expect(captureSpy).toHaveBeenCalledWith({
      orderId: String(orderId),
      providerOrderId: 'order_rzp',
      providerPaymentId: 'pay_rzp',
      actorId: 'system',
      signatureVerified: true,
    });
    expect(WebhookEventModel.findByIdAndUpdate).toHaveBeenCalledWith(
      String(eventRecordId),
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'PROCESSED' }),
      })
    );
  });

  it('accepts official-style Shiprocket webhooks via x-api-key and normalizes tracking fields', async () => {
    const eventRecordId = new Types.ObjectId();
    const originalApiKey = env.SHIPROCKET_WEBHOOK_API_KEY;
    const originalSecret = env.SHIPROCKET_WEBHOOK_SECRET;
    const payload = {
      order_id: 'ALV-20260414-ABCD1234',
      shipment_id: 101,
      current_status: 'Delivered',
      awb: 'AWB12345',
      track_url: 'https://tracking.example/awb12345',
      created_at: new Date().toISOString(),
    } satisfies Record<string, unknown>;
    const rawBody = JSON.stringify(payload);

    env.SHIPROCKET_WEBHOOK_API_KEY = 'shiprocket-api-key';
    env.SHIPROCKET_WEBHOOK_SECRET = undefined;

    vi.spyOn(WebhookEventModel, 'create').mockResolvedValue({ _id: eventRecordId } as never);
    vi.spyOn(WebhookEventModel, 'findByIdAndUpdate').mockResolvedValue(null as never);
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);
    const shipmentSpy = vi
      .spyOn(shipmentService, 'applyShipmentStatusFromWebhook')
      .mockResolvedValue(undefined);

    try {
      await handleShiprocketWebhook(
        rawBody,
        undefined,
        'shiprocket-api-key',
        payload
      );
    } finally {
      env.SHIPROCKET_WEBHOOK_API_KEY = originalApiKey;
      env.SHIPROCKET_WEBHOOK_SECRET = originalSecret;
    }

    expect(WebhookEventModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'SHIPROCKET',
        rawBody,
        payload,
      })
    );
    expect(shipmentSpy).toHaveBeenCalledWith(
      'ALV-20260414-ABCD1234',
      '101',
      'Delivered',
      expect.any(String),
      expect.objectContaining({
        awbCode: 'AWB12345',
        trackingUrl: 'https://tracking.example/awb12345',
      })
    );
    expect(WebhookEventModel.findByIdAndUpdate).toHaveBeenCalledWith(
      String(eventRecordId),
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'PROCESSED' }),
      })
    );
  });
});
