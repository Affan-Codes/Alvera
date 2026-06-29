import { env } from '../config/env.js';
import { razorpayClient } from '../config/razorpay.js';
import { getShiprocketToken } from '../config/shiprocket.js';
import { PAYMENT_STATUS } from '../constants/payment.constants.js';
import { SHIPMENT_STATUS } from '../constants/shipment.constants.js';
import { PaymentModel } from '../models/payment.model.js';
import { ShipmentModel } from '../models/shipment.model.js';
import type { ReconciliationResult } from '../types/reconciliation.types.js';
import { hashString } from '../utils/crypto.js';
import { ExternalServiceError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { applyCapturedPaymentForOrder } from './payment.service.js';
import { createShipmentForOrder } from './shipment.service.js';
import { applyShipmentStatusFromWebhook } from './shipment.service.js';

interface RazorpayPaymentSummary {
  id: string;
  status: string;
}

interface RazorpayOrderPaymentsResponse {
  items: RazorpayPaymentSummary[];
}

interface ShiprocketTrackingResponse {
  tracking_data?: {
    shipment_track?: Array<{
      current_status?: string;
      awb_code?: string;
    }>;
    shipment_track_activities?: Array<{
      activity?: string;
    }>;
    track_url?: string;
  };
}

async function fetchShiprocketTracking(
  providerShipmentId: string
): Promise<ShiprocketTrackingResponse> {
  const token = await getShiprocketToken();
  const path = `/v1/external/courier/track/shipment/${providerShipmentId}`;
  const response = await fetch(`${env.SHIPROCKET_BASE_URL}${path}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new ExternalServiceError('Shiprocket', 'Request failed', {
      status: response.status,
      path,
    });
  }

  return (await response.json()) as ShiprocketTrackingResponse;
}

export async function reconcilePayments(
  staleMinutes: number
): Promise<ReconciliationResult> {
  const staleBefore = new Date(Date.now() - staleMinutes * 60 * 1000);
  const candidates = await PaymentModel.find({
    status: { $in: [PAYMENT_STATUS.CREATED, PAYMENT_STATUS.AUTHORIZED] },
    createdAt: { $lte: staleBefore },
  })
    .sort({ createdAt: 1 })
    .limit(100)
    .lean();

  const result: ReconciliationResult = {
    scope: 'PAYMENTS',
    scanned: candidates.length,
    updated: 0,
    failed: 0,
    items: [],
  };

  for (const payment of candidates) {
    try {
      const providerOrderId = payment.providerOrderId;
      if (!providerOrderId) {
        result.items.push({
          entityId: String(payment._id),
          action: 'NOOP',
          message: 'Payment provider order not yet assigned',
        });
        continue;
      }

      const fetched = (await razorpayClient.orders.fetchPayments(
        providerOrderId
      )) as unknown as RazorpayOrderPaymentsResponse;
      const captured = fetched.items.find((item) => item.status === 'captured');

      if (captured) {
        const captureResult = await applyCapturedPaymentForOrder({
          orderId: String(payment.orderId),
          providerOrderId,
          providerPaymentId: captured.id,
          actorId: 'system',
          signatureVerified: true,
        });
        if (captureResult === 'APPLIED') {
          result.updated += 1;
          result.items.push({
            entityId: String(payment._id),
            action: 'UPDATED',
            message: 'Payment captured with inventory deduction via reconciliation',
          });
        } else if (captureResult === 'NOOP') {
          result.items.push({
            entityId: String(payment._id),
            action: 'NOOP',
            message: 'Payment already reconciled',
          });
        } else {
          result.failed += 1;
          result.items.push({
            entityId: String(payment._id),
            action: 'FAILED',
            message: 'Provider captured payment has insufficient inventory; payment marked failed',
          });
        }
      } else {
        result.items.push({
          entityId: String(payment._id),
          action: 'NOOP',
          message: 'No captured payment found on provider',
        });
      }
    } catch (error) {
      result.failed += 1;
      result.items.push({
        entityId: String(payment._id),
        action: 'FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return result;
}

export async function reconcileShipments(
  staleMinutes: number
): Promise<ReconciliationResult> {
  const staleBefore = new Date(Date.now() - staleMinutes * 60 * 1000);
  const candidates = await ShipmentModel.find({
    status: {
      $in: [
        SHIPMENT_STATUS.PENDING,
        SHIPMENT_STATUS.CREATED,
        SHIPMENT_STATUS.IN_TRANSIT,
        SHIPMENT_STATUS.SHIPPED,
      ],
    },
    updatedAt: { $lte: staleBefore },
  })
    .sort({ updatedAt: 1 })
    .limit(100)
    .lean();

  const result: ReconciliationResult = {
    scope: 'SHIPMENTS',
    scanned: candidates.length,
    updated: 0,
    failed: 0,
    items: [],
  };

  for (const shipment of candidates) {
    try {
      if (!shipment.providerShipmentId) {
        const createdShipment = await createShipmentForOrder(String(shipment.orderId));
        result.items.push({
          entityId: String(shipment._id),
          action: 'UPDATED',
          message: `Shipment creation retried via reconciliation (${createdShipment.status})`,
        });
        result.updated += 1;
        continue;
      }

      const tracking = await fetchShiprocketTracking(shipment.providerShipmentId);
      const payloadHash = hashString(JSON.stringify(tracking));
      const trackingData = tracking.tracking_data;
      const trackEntry = trackingData?.shipment_track?.[0];
      const activityEntry = trackingData?.shipment_track_activities?.[0];
      const awbCode =
        typeof trackEntry?.awb_code === 'string' ? trackEntry.awb_code : undefined;
      const trackingUrl =
        typeof trackingData?.track_url === 'string' ? trackingData.track_url : undefined;
      const status =
        typeof trackEntry?.current_status === 'string'
          ? trackEntry.current_status
          : typeof activityEntry?.activity === 'string'
            ? activityEntry.activity
            : undefined;

      if (!status) {
        await ShipmentModel.updateOne(
          { _id: shipment._id },
          {
            $set: {
              ...(awbCode ? { awbCode } : {}),
              ...(trackingUrl ? { trackingUrl } : {}),
              lastSyncedAt: new Date(),
              lastProviderPayloadHash: payloadHash,
            },
          }
        );
        result.items.push({
          entityId: String(shipment._id),
          action: 'NOOP',
          message: 'No shipment status available from provider',
        });
        continue;
      }

      // Delegate status sync to the existing shipment service
      // applyShipmentStatusFromWebhook handles state transitions safely
      await applyShipmentStatusFromWebhook(
        String(shipment.orderId),
        shipment.providerShipmentId,
        status,
        payloadHash,
        {
          ...(shipment.providerOrderId ? { providerOrderId: shipment.providerOrderId } : {}),
          ...(awbCode ? { awbCode } : {}),
          ...(trackingUrl ? { trackingUrl } : {}),
        }
      );

      result.updated += 1;
      result.items.push({
        entityId: String(shipment._id),
        action: 'UPDATED',
        message: 'Shipment status synced via reconciliation',
      });
    } catch (error) {
      logger.error('Shipment reconciliation failed for shipment', {
        shipmentId: String(shipment._id),
        orderId: String(shipment.orderId),
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      result.failed += 1;
      result.items.push({
        entityId: String(shipment._id),
        action: 'FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  return result;
}
