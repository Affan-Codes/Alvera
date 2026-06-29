import mongoose, { type ClientSession } from 'mongoose';
import { shiprocketRequest } from '../config/shiprocket.js';
import { ORDER_ALLOWED_TRANSITIONS, ORDER_STATUS } from '../constants/order.constants.js';
import {
  SHIPMENT_ALLOWED_TRANSITIONS,
  SHIPMENT_STATUS,
} from '../constants/shipment.constants.js';
import type { OrderStatus } from '../constants/order.constants.js';
import type { ShipmentStatus } from '../constants/shipment.constants.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { ShipmentModel, type ShipmentDocument } from '../models/shipment.model.js';
import { UserModel } from '../models/user.model.js';
import { hashString } from '../utils/crypto.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { createRefundForOrder } from './refund.service.js';

interface ShipmentLookupInput {
  shipmentId?: string;
  providerOrderId?: string;
  orderReference?: string;
  session?: ClientSession;
}

export interface ShipmentWebhookUpdateInput {
  providerOrderId?: string;
  awbCode?: string;
  trackingUrl?: string;
}

interface ShipmentView {
  _id: string;
  orderId: string;
  provider: string;
  providerShipmentId?: string;
  awbCode?: string;
  trackingUrl?: string;
  status: ShipmentStatus;
  lastProviderPayloadHash?: string;
  lastSyncedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

function isDuplicateKeyError(error: unknown): error is { code?: number } {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: number }).code === 11000
  );
}

function toOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }

  return undefined;
}

function toRupeeAmount(amountPaise: number): number {
  return Number((amountPaise / 100).toFixed(2));
}

function mapShipmentStatus(status: string | undefined): ShipmentStatus | null {
  if (!status) {
    return null;
  }

  const normalized = status.toUpperCase();
  if (normalized.includes('RETURN')) {
    return SHIPMENT_STATUS.RETURNED;
  }
  if (normalized.includes('DELIVER')) {
    return SHIPMENT_STATUS.DELIVERED;
  }
  if (normalized.includes('TRANSIT')) {
    return SHIPMENT_STATUS.IN_TRANSIT;
  }
  if (normalized.includes('SHIP')) {
    return SHIPMENT_STATUS.SHIPPED;
  }
  if (normalized.includes('FAIL')) {
    return SHIPMENT_STATUS.FAILED;
  }
  if (normalized.includes('CANCEL')) {
    return SHIPMENT_STATUS.CANCELLED;
  }

  return null;
}

function toShipmentView(shipment: ShipmentDocument & { _id: unknown; orderId: unknown }): ShipmentView {
  return {
    _id: String(shipment._id),
    orderId: String(shipment.orderId),
    provider: shipment.provider,
    ...(shipment.providerShipmentId ? { providerShipmentId: shipment.providerShipmentId } : {}),
    ...(shipment.awbCode ? { awbCode: shipment.awbCode } : {}),
    ...(shipment.trackingUrl ? { trackingUrl: shipment.trackingUrl } : {}),
    status: shipment.status as ShipmentStatus,
    ...(shipment.lastProviderPayloadHash
      ? { lastProviderPayloadHash: shipment.lastProviderPayloadHash }
      : {}),
    ...(shipment.lastSyncedAt ? { lastSyncedAt: shipment.lastSyncedAt } : {}),
    ...(shipment.createdAt ? { createdAt: shipment.createdAt } : {}),
    ...(shipment.updatedAt ? { updatedAt: shipment.updatedAt } : {}),
  };
}

async function findShipmentForProviderEvent(
  input: ShipmentLookupInput
): Promise<
  | (ShipmentDocument & {
      _id: unknown;
      orderId: unknown;
      save: (options?: { session?: ClientSession }) => Promise<unknown>;
    })
  | null
> {
  const { shipmentId, providerOrderId, orderReference, session } = input;

  if (shipmentId) {
    const shipmentQuery = ShipmentModel.findOne({ providerShipmentId: shipmentId });
    if (session) {
      shipmentQuery.session(session);
    }
    const shipment = await shipmentQuery;
    if (shipment) {
      return shipment as never;
    }
  }

  if (providerOrderId) {
    const shipmentQuery = ShipmentModel.findOne({ providerOrderId });
    if (session) {
      shipmentQuery.session(session);
    }
    const shipment = await shipmentQuery;
    if (shipment) {
      return shipment as never;
    }
  }

  if (!orderReference) {
    return null;
  }

  if (mongoose.Types.ObjectId.isValid(orderReference)) {
    const shipmentQuery = ShipmentModel.findOne({
      orderId: new mongoose.Types.ObjectId(orderReference),
    });
    if (session) {
      shipmentQuery.session(session);
    }
    const shipment = await shipmentQuery;
    if (shipment) {
      return shipment as never;
    }
  }

  const orderQuery = OrderModel.findOne({ orderNumber: orderReference }).select('_id');
  if (session) {
    orderQuery.session(session);
  }
  const order = await orderQuery.lean();
  if (!order) {
    return null;
  }

  const shipmentQuery = ShipmentModel.findOne({ orderId: order._id });
  if (session) {
    shipmentQuery.session(session);
  }

  return (await shipmentQuery) as never;
}

function applyTrackingFields(
  shipment: {
    providerOrderId?: string | null;
    awbCode?: string | null;
    trackingUrl?: string | null;
  },
  update: ShipmentWebhookUpdateInput
): void {
  if (update.providerOrderId && !shipment.providerOrderId) {
    shipment.providerOrderId = update.providerOrderId;
  }

  if (update.awbCode) {
    shipment.awbCode = update.awbCode;
  }

  if (update.trackingUrl) {
    shipment.trackingUrl = update.trackingUrl;
  }
}

async function transitionOrderForShipmentEvent(
  order:
    | {
        _id: unknown;
        status: OrderStatus;
        save: (options?: { session?: ClientSession }) => Promise<unknown>;
      }
    | null,
  targetStatus: OrderStatus,
  shipmentId: string,
  payloadHash: string,
  metadata: Record<string, unknown>,
  session?: ClientSession
): Promise<boolean> {
  if (!order) return false;

  const allowedOrderTransitions = ORDER_ALLOWED_TRANSITIONS[order.status];
  if (!allowedOrderTransitions.includes(targetStatus)) {
    logger.warn('Ignoring shipment webhook due to invalid order transition', {
      orderId: String(order._id),
      shipmentId,
      from: order.status,
      to: targetStatus,
      ...metadata,
    });
    await writeAuditEvent({
      eventType: 'ORDER_SHIPMENT_TRANSITION_IGNORED',
      actorId: 'system',
      entityType: 'ORDER',
      entityId: String(order._id),
      payloadHash,
      metadata: { from: order.status, to: targetStatus, ...metadata },
    });
    return false;
  }

  assertTransition(order.status, targetStatus, ORDER_ALLOWED_TRANSITIONS, 'order');
  order.status = targetStatus;
  await order.save(session ? { session } : undefined);
  return true;
}

export async function createShipmentForOrder(
  orderId: string
): Promise<{ shipmentId: string; status: string }> {
  const order = await OrderModel.findById(orderId).lean();
  if (!order) throw new NotFoundError('Order not found');
  if (
    order.status !== ORDER_STATUS.CONFIRMED &&
    order.status !== ORDER_STATUS.PROCESSING &&
    order.status !== ORDER_STATUS.SHIPPED
  ) {
    throw new ConflictError('Shipment can be created only for confirmed or active orders');
  }

  let shipment = await ShipmentModel.findOne({ orderId: order._id });
  if (!shipment) {
    try {
      shipment = await ShipmentModel.create({
        orderId: order._id,
        status: SHIPMENT_STATUS.PENDING,
        provider: 'SHIPROCKET',
      });
    } catch (error) {
      if (!isDuplicateKeyError(error)) {
        throw error;
      }
      shipment = await ShipmentModel.findOne({ orderId: order._id });
      if (!shipment) {
        throw new ConflictError('Shipment creation conflict');
      }
    }
  }

  if (shipment.status !== SHIPMENT_STATUS.PENDING) {
    return { shipmentId: String(shipment._id), status: shipment.status };
  }

  const items = await OrderItemModel.find({ orderId: order._id }).lean();
  const user = await UserModel.findById(order.userId).select('email').lean();
  const payload = {
    order_id: order.orderNumber,
    order_date: new Date().toISOString(),
    billing_customer_name: order.shippingFullName,
    billing_address: order.shippingLine1,
    billing_city: order.shippingCity,
    billing_state: order.shippingState,
    billing_pincode: order.shippingPincode,
    billing_country: order.shippingCountry,
    billing_email: user?.email ?? '',
    billing_phone: order.shippingPhone,
    shipping_is_billing: true,
    order_items: items.map((item) => ({
      name: item.productName,
      sku: item.sku,
      units: item.quantity,
      selling_price: toRupeeAmount(item.unitPrice),
    })),
    payment_method: 'Prepaid',
    sub_total: toRupeeAmount(order.subtotal),
    shipping_charges: toRupeeAmount(order.shippingAmount),
  };

  const response = (await shiprocketRequest(
    '/v1/external/orders/create/adhoc',
    payload
  )) as Record<string, unknown>;
  const responseHash = hashString(JSON.stringify(response));
  const providerShipmentId = toOptionalString(response.shipment_id);
  const providerOrderId =
    toOptionalString(response.sr_order_id) ??
    toOptionalString(response.shiprocket_order_id) ??
    (() => {
      const fallbackOrderId =
        toOptionalString(response.order_id) ?? toOptionalString(response.orderId);
      if (!fallbackOrderId || fallbackOrderId === order.orderNumber) {
        return undefined;
      }
      return fallbackOrderId;
    })();
  const awbCode =
    toOptionalString(response.awb_code) ??
    toOptionalString(response.awb);
  const trackingUrl =
    toOptionalString(response.tracking_url) ??
    toOptionalString(response.track_url);

  assertTransition(
    shipment.status,
    SHIPMENT_STATUS.CREATED,
    SHIPMENT_ALLOWED_TRANSITIONS,
    'shipment'
  );
  shipment.status = SHIPMENT_STATUS.CREATED;
  if (providerShipmentId) {
    shipment.providerShipmentId = providerShipmentId;
  }
  if (providerOrderId) {
    shipment.providerOrderId = providerOrderId;
  }
  if (awbCode) {
    shipment.awbCode = awbCode;
  }
  if (trackingUrl) {
    shipment.trackingUrl = trackingUrl;
  }
  shipment.lastProviderPayloadHash = responseHash;
  shipment.lastSyncedAt = new Date();
  await shipment.save();

  const orderDoc = await OrderModel.findById(order._id);
  if (orderDoc && orderDoc.status === ORDER_STATUS.PROCESSING) {
    await transitionOrderForShipmentEvent(
      orderDoc,
      ORDER_STATUS.SHIPPED,
      String(shipment._id),
      responseHash,
      { reason: 'shipment_created' }
    );
  }

  await writeAuditEvent({
    eventType: 'SHIPMENT_CREATED',
    actorId: 'system',
    entityType: 'SHIPMENT',
    entityId: String(shipment._id),
    payloadHash: responseHash,
    metadata: { orderId: String(order._id) },
  });

  return { shipmentId: String(shipment._id), status: shipment.status };
}

export async function getShipmentByOrder(
  orderId: string
): Promise<ShipmentView | null> {
  const shipment = await ShipmentModel.findOne({ orderId }).lean();
  if (!shipment) return null;
  return toShipmentView(shipment as never);
}

export async function applyShipmentStatusFromWebhook(
  orderReference: string,
  shipmentId: string | undefined,
  status: string | undefined,
  payloadHash: string,
  update: ShipmentWebhookUpdateInput = {}
): Promise<void> {
  const mappedStatus = mapShipmentStatus(status);

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const lookupInput: ShipmentLookupInput = { orderReference, session };
      if (shipmentId) {
        lookupInput.shipmentId = shipmentId;
      }
      if (update.providerOrderId) {
        lookupInput.providerOrderId = update.providerOrderId;
      }

      const shipment = await findShipmentForProviderEvent(lookupInput);
      if (!shipment) throw new NotFoundError('Shipment not found');

      applyTrackingFields(shipment, update);

      if (!mappedStatus) {
        logger.warn('Ignoring unknown shipment webhook status', {
          orderReference,
          shipmentId,
          status,
        });
        shipment.lastProviderPayloadHash = payloadHash;
        shipment.lastSyncedAt = new Date();
        await shipment.save({ session });
        return;
      }

      const previousStatus = shipment.status;
      if (shipment.status !== mappedStatus) {
        const allowedTransitions = SHIPMENT_ALLOWED_TRANSITIONS[shipment.status];
        if (!allowedTransitions.includes(mappedStatus)) {
          logger.warn('Ignoring out-of-order shipment webhook transition', {
            shipmentId: String(shipment._id),
            from: shipment.status,
            to: mappedStatus,
            status,
          });
          shipment.lastProviderPayloadHash = payloadHash;
          shipment.lastSyncedAt = new Date();
          await shipment.save({ session });
          await writeAuditEvent({
            eventType: 'SHIPMENT_WEBHOOK_TRANSITION_IGNORED',
            actorId: 'system',
            entityType: 'SHIPMENT',
            entityId: String(shipment._id),
            payloadHash,
            metadata: {
              from: shipment.status,
              to: mappedStatus,
              ...(status ? { status } : {}),
            },
          });
          return;
        }
        assertTransition(shipment.status, mappedStatus, SHIPMENT_ALLOWED_TRANSITIONS, 'shipment');
        shipment.status = mappedStatus;
      }

      if (
        previousStatus !== SHIPMENT_STATUS.RETURNED &&
        mappedStatus === SHIPMENT_STATUS.RETURNED
      ) {
        await createRefundForOrder(String(shipment.orderId), 'Shipment returned', {
          session,
          initiatedBy: 'system',
        });
      }

      shipment.lastProviderPayloadHash = payloadHash;
      shipment.lastSyncedAt = new Date();
      await shipment.save({ session });

      const order = await OrderModel.findById(shipment.orderId).session(session);
      if (!order) return;

      if (
        (mappedStatus === SHIPMENT_STATUS.IN_TRANSIT || mappedStatus === SHIPMENT_STATUS.SHIPPED) &&
        order.status !== ORDER_STATUS.SHIPPED
      ) {
        if (order.status === ORDER_STATUS.CONFIRMED) {
          const movedToProcessing = await transitionOrderForShipmentEvent(
            order,
            ORDER_STATUS.PROCESSING,
            String(shipment._id),
            payloadHash,
            { shipmentStatus: mappedStatus, reason: 'advance_to_shipped' },
            session
          );
          if (!movedToProcessing) {
            return;
          }
        }

        if (order.status === ORDER_STATUS.PROCESSING) {
          await transitionOrderForShipmentEvent(
            order,
            ORDER_STATUS.SHIPPED,
            String(shipment._id),
            payloadHash,
            { shipmentStatus: mappedStatus, reason: 'advance_to_shipped' },
            session
          );
        }
      }

      if (mappedStatus === SHIPMENT_STATUS.DELIVERED && order.status !== ORDER_STATUS.DELIVERED) {
        if (order.status === ORDER_STATUS.CONFIRMED) {
          const movedToProcessing = await transitionOrderForShipmentEvent(
            order,
            ORDER_STATUS.PROCESSING,
            String(shipment._id),
            payloadHash,
            { shipmentStatus: mappedStatus, reason: 'prepare_delivered' },
            session
          );
          if (!movedToProcessing) {
            return;
          }
        }
        if (order.status === ORDER_STATUS.PROCESSING) {
          const movedToShipped = await transitionOrderForShipmentEvent(
            order,
            ORDER_STATUS.SHIPPED,
            String(shipment._id),
            payloadHash,
            { shipmentStatus: mappedStatus, reason: 'prepare_delivered' },
            session
          );
          if (!movedToShipped) {
            return;
          }
        }

        await transitionOrderForShipmentEvent(
          order,
          ORDER_STATUS.DELIVERED,
          String(shipment._id),
          payloadHash,
          { shipmentStatus: mappedStatus, reason: 'shipment_delivered' },
          session
        );
      }
    });
  } finally {
    session.endSession();
  }
}
