import mongoose, { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ORDER_STATUS } from '../src/constants/order.constants.js';
import { SHIPMENT_STATUS } from '../src/constants/shipment.constants.js';
import { OrderItemModel } from '../src/models/orderItem.model.js';
import { OrderModel } from '../src/models/order.model.js';
import { ShipmentModel } from '../src/models/shipment.model.js';
import { UserModel } from '../src/models/user.model.js';
import * as shiprocketConfig from '../src/config/shiprocket.js';
import * as auditService from '../src/services/audit.service.js';
import * as refundService from '../src/services/refund.service.js';
import {
  applyShipmentStatusFromWebhook,
  createShipmentForOrder,
} from '../src/services/shipment.service.js';

function mockLeanQuery<T>(value: T) {
  return {
    select: vi.fn().mockReturnThis(),
    session: vi.fn().mockReturnThis(),
    lean: vi.fn().mockResolvedValue(value),
  } as never;
}

function mockSessionQuery<T>(value: T) {
  const query = {
    session: vi.fn(),
    then: vi.fn((onFulfilled?: (resolved: T) => unknown, onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(value).then(onFulfilled, onRejected)
    ),
    catch: vi.fn((onRejected?: (reason: unknown) => unknown) =>
      Promise.resolve(value).catch(onRejected)
    ),
    finally: vi.fn((onFinally?: (() => void) | undefined) =>
      Promise.resolve(value).finally(onFinally)
    ),
  };
  query.session.mockReturnValue(query);
  return query as never;
}

function createMockSession() {
  return {
    withTransaction: vi.fn(async (callback: () => Promise<void>) => {
      await callback();
    }),
    endSession: vi.fn(),
  };
}

describe('shipment service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates Shiprocket payloads with rupee values and stores tracking fields', async () => {
    const orderId = new Types.ObjectId();
    const shipmentId = new Types.ObjectId();
    const shipment = {
      _id: shipmentId,
      status: SHIPMENT_STATUS.PENDING,
      providerShipmentId: undefined as string | undefined,
      providerOrderId: undefined as string | undefined,
      awbCode: undefined as string | undefined,
      trackingUrl: undefined as string | undefined,
      lastProviderPayloadHash: undefined as string | undefined,
      lastSyncedAt: undefined as Date | undefined,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(OrderModel, 'findById')
      .mockReturnValueOnce(
        mockLeanQuery({
          _id: orderId,
          userId: new Types.ObjectId(),
          orderNumber: 'ALV-20260414-ABCD1234',
          status: ORDER_STATUS.CONFIRMED,
          shippingFullName: 'Aaysha',
          shippingLine1: '123 Main Street',
          shippingCity: 'Mumbai',
          shippingState: 'Maharashtra',
          shippingPincode: '400001',
          shippingCountry: 'IN',
          shippingPhone: '9999999999',
          subtotal: 50000,
          shippingAmount: 10000,
        })
      )
      .mockResolvedValueOnce({
        _id: orderId,
        status: ORDER_STATUS.CONFIRMED,
      } as never);
    vi.spyOn(ShipmentModel, 'findOne').mockResolvedValue(shipment as never);
    vi.spyOn(OrderItemModel, 'find').mockReturnValue(
      mockLeanQuery([
        {
          productName: 'Silk Kurta',
          sku: 'SKU-1',
          quantity: 2,
          unitPrice: 25000,
        },
      ])
    );
    vi.spyOn(UserModel, 'findById').mockReturnValue(
      mockLeanQuery({
        email: 'customer@example.com',
      })
    );
    const shiprocketSpy = vi
      .spyOn(shiprocketConfig, 'shiprocketRequest')
      .mockResolvedValue({
        shipment_id: 101,
        sr_order_id: 202,
        awb_code: 'AWB12345',
        tracking_url: 'https://tracking.example/awb12345',
      });
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);

    const result = await createShipmentForOrder(String(orderId));

    expect(shiprocketSpy).toHaveBeenCalledWith(
      '/v1/external/orders/create/adhoc',
      expect.objectContaining({
        sub_total: 500,
        shipping_charges: 100,
        order_items: [
          expect.objectContaining({
            selling_price: 250,
          }),
        ],
      })
    );
    expect(result).toEqual({
      shipmentId: String(shipmentId),
      status: SHIPMENT_STATUS.CREATED,
    });
    expect(shipment.providerShipmentId).toBe('101');
    expect(shipment.providerOrderId).toBe('202');
    expect(shipment.awbCode).toBe('AWB12345');
    expect(shipment.trackingUrl).toBe('https://tracking.example/awb12345');
    expect(shipment.save).toHaveBeenCalledTimes(1);
  });

  it('resolves webhook updates by internal order number and stores tracking fields', async () => {
    const orderId = new Types.ObjectId();
    const shipmentId = new Types.ObjectId();
    const session = createMockSession();
    const shipment = {
      _id: shipmentId,
      orderId,
      status: SHIPMENT_STATUS.CREATED,
      providerOrderId: undefined as string | undefined,
      awbCode: undefined as string | undefined,
      trackingUrl: undefined as string | undefined,
      lastProviderPayloadHash: undefined as string | undefined,
      lastSyncedAt: undefined as Date | undefined,
      save: vi.fn().mockResolvedValue(undefined),
    };
    const order = {
      _id: orderId,
      status: ORDER_STATUS.SHIPPED,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(OrderModel, 'findOne').mockReturnValue(
      mockLeanQuery({
        _id: orderId,
      })
    );
    vi.spyOn(ShipmentModel, 'findOne').mockReturnValue(
      mockSessionQuery(shipment)
    );
    vi.spyOn(OrderModel, 'findById').mockImplementation(() => mockSessionQuery(order));
    const refundSpy = vi.spyOn(refundService, 'createRefundForOrder').mockResolvedValue({
      refundId: 'refund-1',
      status: 'INITIATED',
    } as never);

    await applyShipmentStatusFromWebhook(
      'ALV-20260414-ABCD1234',
      undefined,
      'Shipped',
      'payload-hash',
      {
        providerOrderId: '202',
        awbCode: 'AWB12345',
        trackingUrl: 'https://tracking.example/awb12345',
      }
    );

    expect(shipment.status).toBe(SHIPMENT_STATUS.SHIPPED);
    expect(shipment.providerOrderId).toBe('202');
    expect(shipment.awbCode).toBe('AWB12345');
    expect(shipment.trackingUrl).toBe('https://tracking.example/awb12345');
    expect(shipment.save).toHaveBeenCalled();
    expect(refundSpy).not.toHaveBeenCalled();
  });
});
