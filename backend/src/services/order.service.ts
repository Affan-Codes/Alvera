import mongoose, { type ClientSession } from 'mongoose';
import { env } from '../config/env.js';
import { ORDER_STATUS, ORDER_ALLOWED_TRANSITIONS } from '../constants/order.constants.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import type { OrderDocument } from '../models/order.model.js';
import type { OrderItemDocument } from '../models/orderItem.model.js';
import { AddressModel } from '../models/address.model.js';
import { CouponRedemptionCounterModel } from '../models/couponRedemptionCounter.model.js';
import { CouponModel } from '../models/coupon.model.js';
import { CouponUsageModel } from '../models/couponUsage.model.js';
import { PaymentModel } from '../models/payment.model.js';
import { OrderStatusHistoryModel } from '../models/orderStatusHistory.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductVariantModel } from '../models/productVariant.model.js';
import type { CreateOrderInput } from '../validators/order.validator.js';
import {
  computeShippingPaise,
  computeTaxPaise,
  toStorageUnits,
} from '../utils/money.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { writeOrderStatusHistory } from './orderStatusHistory.service.js';
import { hashString, secureRandomHex } from '../utils/crypto.js';
import { UserModel } from '../models/user.model.js';
import { PAYMENT_STATUS } from '../constants/payment.constants.js';
import { validateAndApplyCoupon } from './coupon.service.js';
import type {
  OrderDetailDTO,
  OrderItemDTO,
  OrderSummaryDTO,
  OrderTimelineEntryDTO,
} from '../types/order.types.js';

function transitionOrderStatus(
  order: { status: (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS] },
  target: (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS]
): void {
  assertTransition(order.status, target, ORDER_ALLOWED_TRANSITIONS, 'order');
  order.status = target;
}

interface PricedItem {
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  thumbnailUrl: string;
  quantity: number;
  unitPrice: number;
  originalPrice: number;
  lineTotal: number;
}

export interface OrderDetailResult {
  order: OrderDocument;
  items: OrderItemDocument[];
}

function buildOrderNumber(): string {
  return `ALV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${secureRandomHex(4).toUpperCase()}`;
}

interface OrderDtoSource {
  _id: unknown;
  userId: unknown;
  orderNumber: string;
  status: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCode?: string | null | undefined;
  couponDiscountAmount?: number | null | undefined;
  couponSnapshot?: unknown;
  shippingFullName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2?: string | null | undefined;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  shippingCountry: string;
  paidAt?: Date | string | null | undefined;
  placedAt: Date | string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface OrderItemDtoSource {
  _id: unknown;
  orderId: unknown;
  productId: unknown;
  variantId: unknown;
  sku: string;
  productName: string;
  size: string;
  color: string;
  thumbnailUrl?: string | null | undefined;
  originalPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

interface CreatedOrderResult {
  orderId: string;
  orderNumber: string;
  totalAmount: number;
  couponDiscountAmount: number;
}

interface DuplicateKeyErrorLike {
  code?: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
  message?: string;
}

function toOptionalIsoString(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  return value instanceof Date ? value.toISOString() : String(value);
}

function toRequiredIsoString(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

function toOrderSummaryDTO(
  order: OrderDtoSource,
  paymentStatus: string | null = null
): OrderSummaryDTO {
  return {
    _id: String(order._id),
    id: String(order._id),
    orderNumber: order.orderNumber,
    userId: String(order.userId),
    status: order.status,
    currency: order.currency,
    subtotal: order.subtotal,
    taxAmount: order.taxAmount,
    shippingAmount: order.shippingAmount,
    totalAmount: order.totalAmount,
    couponCode: order.couponCode ?? null,
    couponDiscountAmount: order.couponDiscountAmount ?? 0,
    couponSnapshot: order.couponSnapshot ?? null,
    shippingFullName: order.shippingFullName,
    shippingPhone: order.shippingPhone,
    shippingLine1: order.shippingLine1,
    shippingLine2: order.shippingLine2 ?? null,
    shippingCity: order.shippingCity,
    shippingState: order.shippingState,
    shippingPincode: order.shippingPincode,
    shippingCountry: order.shippingCountry,
    paidAt: toOptionalIsoString(order.paidAt),
    placedAt: toRequiredIsoString(order.placedAt),
    createdAt: toRequiredIsoString(order.createdAt),
    updatedAt: toRequiredIsoString(order.updatedAt),
    paymentStatus,
  };
}

function toOrderItemDTO(item: OrderItemDtoSource): OrderItemDTO {
  return {
    _id: String(item._id),
    orderId: String(item.orderId),
    productId: String(item.productId),
    variantId: String(item.variantId),
    sku: item.sku,
    productName: item.productName,
    size: item.size,
    color: item.color,
    thumbnailUrl: item.thumbnailUrl ?? null,
    originalPrice: item.originalPrice,
    unitPrice: item.unitPrice,
    quantity: item.quantity,
    lineTotal: item.lineTotal,
    createdAt: toRequiredIsoString(item.createdAt),
    updatedAt: toRequiredIsoString(item.updatedAt),
  };
}

function isOrderNumberDuplicateKeyError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }

  const duplicateError = error as DuplicateKeyErrorLike;
  if (duplicateError.code !== 11000) {
    return false;
  }

  if (duplicateError.keyPattern && 'orderNumber' in duplicateError.keyPattern) {
    return true;
  }

  if (duplicateError.keyValue && 'orderNumber' in duplicateError.keyValue) {
    return true;
  }

  return typeof duplicateError.message === 'string' && duplicateError.message.includes('orderNumber');
}

async function loadLatestPaymentStatuses(
  orderIds: string[]
): Promise<Map<string, string | null>> {
  if (orderIds.length === 0) {
    return new Map();
  }

  const payments = await PaymentModel.find({ orderId: { $in: orderIds } })
    .select('orderId status createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const paymentStatuses = new Map<string, string | null>();
  for (const payment of payments) {
    const key = String(payment.orderId);
    if (!paymentStatuses.has(key)) {
      paymentStatuses.set(key, payment.status);
    }
  }

  return paymentStatuses;
}

async function releaseCouponUsageForCancelledOrder(
  orderId: string,
  userId: string,
  session: ClientSession
): Promise<void> {
  const usageMarkerQuery = CouponUsageModel.findOneAndDelete({ orderId, userId }).select('couponId');
  usageMarkerQuery.session(session);
  const usageMarker = await usageMarkerQuery.lean();

  if (!usageMarker) {
    return;
  }

  await CouponModel.updateOne(
    { _id: usageMarker.couponId, usageCount: { $gt: 0 } },
    { $inc: { usageCount: -1 } },
    { session }
  );

  const counterQuery = CouponRedemptionCounterModel.findOne({
    couponId: usageMarker.couponId,
    userId,
  }).select('_id usageCount');
  counterQuery.session(session);
  const counter = await counterQuery.lean();

  if (!counter) {
    return;
  }

  if (counter.usageCount <= 1) {
    await CouponRedemptionCounterModel.deleteOne({ _id: counter._id }, { session });
    return;
  }

  await CouponRedemptionCounterModel.updateOne(
    { _id: counter._id, usageCount: { $gt: 0 } },
    { $inc: { usageCount: -1 } },
    { session }
  );
}

async function priceOrderItems(input: CreateOrderInput): Promise<PricedItem[]> {
  const variantIds = input.items.map((item) => item.variantId);
  const quantityMap = new Map<string, number>();
  for (const item of input.items) {
    const key = String(item.variantId);
    quantityMap.set(key, (quantityMap.get(key) ?? 0) + item.quantity);
  }

  const variants = await ProductVariantModel.find({ _id: { $in: variantIds } })
    .select('_id productId sku price salePrice size color thumbnailUrl isActive')
    .lean();

  const foundIds = new Set(variants.map((variant) => String(variant._id)));
  for (const id of variantIds) {
    if (!foundIds.has(String(id))) {
      throw new NotFoundError(`Variant not available: ${id}`);
    }
  }

  const inactiveVariant = variants.find((variant) => !variant.isActive);
  if (inactiveVariant) {
    throw new NotFoundError(`Variant not available: ${inactiveVariant.sku}`);
  }

  const productIds = [...new Set(variants.map((variant) => String(variant.productId)))];
  const products = await ProductModel.find({ _id: { $in: productIds } })
    .select('_id name isActive')
    .lean();
  const productMap = new Map(products.map((product) => [String(product._id), product]));

  return variants.map((variant) => {
    const quantity = quantityMap.get(String(variant._id)) ?? 0;
    const product = productMap.get(String(variant.productId));
    if (!product || !product.isActive) {
      throw new NotFoundError(`Product not available for variant ${variant.sku}`);
    }
    const originalPrice = variant.price;
    const unitPrice =
      variant.salePrice !== null && variant.salePrice !== undefined
        ? variant.salePrice
        : variant.price;
    return {
      productId: String(variant.productId),
      variantId: String(variant._id),
      sku: variant.sku,
      productName: product.name,
      size: variant.size,
      color: variant.color,
      thumbnailUrl: variant.thumbnailUrl,
      quantity,
      unitPrice,
      originalPrice,
      lineTotal: unitPrice * quantity,
    };
  });
}

export async function createOrder(
  userId: string,
  input: CreateOrderInput
): Promise<{ orderId: string; orderNumber: string }> {
  const user = await UserModel.findById(userId).select('_id isPhoneVerified').lean();
  if (!user) throw new NotFoundError('User not found');
  if (!user.isPhoneVerified) {
    throw new ValidationError('Phone verification required before checkout');
  }

  const address = await AddressModel.findOne({
    _id: input.addressId,
    userId: user._id,
  })
    .select('fullName phone line1 line2 city state pincode country')
    .lean();

  if (!address) {
    throw new ValidationError('Invalid shipping address');
  }

  const pricedItems = await priceOrderItems(input);

  const subtotal = pricedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const taxAmount = computeTaxPaise(subtotal, env.ORDER_TAX_RATE);
  const shippingAmount = computeShippingPaise(
    subtotal,
    env.ORDER_FREE_SHIPPING_THRESHOLD,
    env.ORDER_FLAT_SHIPPING_FEE
  );
  const totalAmount = subtotal + taxAmount + shippingAmount;
  const clientTotals = input.clientTotals
    ? {
        subtotal: toStorageUnits(input.clientTotals.subtotal),
        taxAmount: toStorageUnits(input.clientTotals.taxAmount),
        shippingAmount: toStorageUnits(input.clientTotals.shippingAmount),
        totalAmount: toStorageUnits(input.clientTotals.totalAmount),
      }
    : null;

  if (clientTotals) {
    if (
      clientTotals.subtotal !== subtotal ||
      clientTotals.taxAmount !== taxAmount ||
      clientTotals.shippingAmount !== shippingAmount ||
      (!input.couponCode && clientTotals.totalAmount !== totalAmount)
    ) {
      throw new ConflictError('Client totals mismatch with server recalculation');
    }
  }

  let createdOrder: CreatedOrderResult | null = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      const createdOrderAttempt = await session.withTransaction(async () => {
        const orderNumber = buildOrderNumber();
        const order = await OrderModel.create(
          [
            {
              orderNumber,
              userId,
              status: ORDER_STATUS.PENDING_PAYMENT,
              subtotal,
              taxAmount,
              shippingAmount,
              totalAmount,
              addressId: address._id,
              shippingFullName: address.fullName,
              shippingPhone: address.phone,
              shippingLine1: address.line1,
              shippingLine2: address.line2 ?? null,
              shippingCity: address.city,
              shippingState: address.state,
              shippingPincode: address.pincode,
              shippingCountry: address.country,
              phoneVerifiedAt: new Date(),
            },
          ],
          { session }
        );

        const orderDoc = order[0];
        if (!orderDoc) throw new ValidationError('Order document not created');

        if (input.couponCode) {
          const couponResult = await validateAndApplyCoupon(
            userId,
            String(orderDoc._id),
            input.couponCode,
            session
          );
          orderDoc.couponCode = couponResult.couponSnapshot.code;
          orderDoc.couponDiscountAmount = couponResult.discountAmount;
          orderDoc.couponSnapshot = couponResult.couponSnapshot;
          orderDoc.totalAmount = Math.max(0, orderDoc.totalAmount - couponResult.discountAmount);
          await orderDoc.save({ session });
        }

        if (clientTotals && clientTotals.totalAmount !== orderDoc.totalAmount) {
          throw new ConflictError('Client totals mismatch with server recalculation');
        }

        await OrderItemModel.insertMany(
          pricedItems.map((item) => ({
            orderId: orderDoc._id,
            productId: item.productId,
            variantId: item.variantId,
            sku: item.sku,
            productName: item.productName,
            size: item.size,
            color: item.color,
            thumbnailUrl: item.thumbnailUrl,
            originalPrice: item.originalPrice,
            unitPrice: item.unitPrice,
            quantity: item.quantity,
            lineTotal: item.lineTotal,
          })),
          { session }
        );

        return {
          orderId: String(orderDoc._id),
          orderNumber: orderDoc.orderNumber,
          totalAmount: orderDoc.totalAmount,
          couponDiscountAmount: orderDoc.couponDiscountAmount ?? 0,
        };
      });

      if (!createdOrderAttempt) {
        throw new ValidationError('Order creation failed');
      }

      createdOrder = createdOrderAttempt;
      break;
    } catch (error) {
      if (isOrderNumberDuplicateKeyError(error)) {
        if (attempt === 3) {
          throw new ConflictError('Unable to allocate a unique order number. Please retry checkout.');
        }

        continue;
      }

      throw error;
    } finally {
      session.endSession();
    }
  }

  if (!createdOrder) {
    throw new ConflictError('Unable to allocate a unique order number. Please retry checkout.');
  }

  await writeAuditEvent({
    eventType: 'ORDER_CREATED',
    actorId: userId,
    entityType: 'ORDER',
    entityId: createdOrder.orderId,
    payloadHash: hashString(
      JSON.stringify({ orderNumber: createdOrder.orderNumber })
    ),
    metadata: {
      subtotal,
      totalAmount: createdOrder.totalAmount,
      couponDiscountAmount: createdOrder.couponDiscountAmount,
      itemCount: pricedItems.length,
    },
  });

  return {
    orderId: createdOrder.orderId,
    orderNumber: createdOrder.orderNumber,
  };
}

export async function getOrderForUser(
  orderId: string,
  userId: string,
  isAdmin: boolean
): Promise<OrderDetailDTO> {
  const order = await OrderModel.findById(orderId).lean();
  if (!order) throw new NotFoundError('Order not found');
  if (!isAdmin && String(order.userId) !== userId) {
    throw new ForbiddenError('Access denied');
  }

  const [items, paymentStatuses] = await Promise.all([
    OrderItemModel.find({ orderId: order._id }).lean(),
    loadLatestPaymentStatuses([String(order._id)]),
  ]);

  const paymentStatus = paymentStatuses.get(String(order._id)) ?? null;
  const orderSummary: OrderSummaryDTO & { paymentStatus: string | null } = {
    ...toOrderSummaryDTO(order, paymentStatus),
    paymentStatus,
  };
  const itemDtos = items.map((item) => toOrderItemDTO(item));

  return { order: orderSummary, items: itemDtos };
}

export async function cancelOrder(orderId: string, userId: string): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(session);
      if (!order) throw new NotFoundError('Order not found');
      if (String(order.userId) !== userId) {
        throw new ForbiddenError('Order does not belong to user');
      }

      const payment = await PaymentModel.findOne({ orderId: order._id }).session(session);
      if (payment && payment.status === PAYMENT_STATUS.CAPTURED) {
        throw new ConflictError(
          'Cannot cancel an order with a captured payment. Request a refund instead.'
        );
      }
      if (
        payment &&
        (
          payment.status === PAYMENT_STATUS.CREATED ||
          payment.status === PAYMENT_STATUS.AUTHORIZED ||
          (
            payment.status === PAYMENT_STATUS.PENDING_PROVIDER &&
            Boolean(payment.providerOrderId)
          )
        )
      ) {
        throw new ConflictError(
          'Cannot cancel an order with an active payment attempt. Please wait for payment to complete or fail.'
        );
      }

      const previousStatus = order.status;
      transitionOrderStatus(order, ORDER_STATUS.CANCELLED);
      await releaseCouponUsageForCancelledOrder(String(order._id), userId, session);
      await order.save({ session });
      await writeOrderStatusHistory({
        orderId: String(order._id),
        fromStatus: previousStatus,
        toStatus: order.status,
        triggeredBy: userId,
        trigger: 'USER_CANCEL',
        session,
      });
    });
  } finally {
    session.endSession();
  }
}

export async function listMyOrders(
  userId: string,
  page = 1,
  limit = 20
): Promise<{ orders: OrderSummaryDTO[]; total: number }> {
  const skip = (page - 1) * limit;
  const [orders, total] = await Promise.all([
    OrderModel.find({ userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select(
        '_id orderNumber userId status currency subtotal taxAmount shippingAmount totalAmount shippingFullName shippingPhone shippingLine1 shippingLine2 shippingCity shippingState shippingPincode shippingCountry phoneVerifiedAt paidAt placedAt createdAt updatedAt couponCode couponDiscountAmount couponSnapshot'
      )
      .lean(),
    OrderModel.countDocuments({ userId }),
  ]);
  const paymentStatuses = await loadLatestPaymentStatuses(
    orders.map((order) => String(order._id))
  );

  return {
    orders: orders.map((order) =>
      toOrderSummaryDTO(order, paymentStatuses.get(String(order._id)) ?? null)
    ),
    total,
  };
}

export async function getOrderTimeline(
  orderId: string,
  userId: string,
  isAdmin: boolean
): Promise<OrderTimelineEntryDTO[]> {
  const order = await OrderModel.findById(orderId).select('userId').lean();
  if (!order) throw new NotFoundError('Order not found');
  if (!isAdmin && String(order.userId) !== userId) {
    throw new ForbiddenError('Access denied');
  }

  const history = await OrderStatusHistoryModel.find({ orderId: order._id })
    .sort({ createdAt: 1 })
    .select('_id fromStatus toStatus triggeredBy trigger createdAt')
    .lean();

  return history.map((entry): OrderTimelineEntryDTO => ({
    _id: String(entry._id),
    fromStatus: entry.fromStatus,
    toStatus: entry.toStatus,
    triggeredBy: String(entry.triggeredBy),
    trigger: entry.trigger,
    createdAt:
      entry.createdAt instanceof Date ? entry.createdAt.toISOString() : String(entry.createdAt),
  }));
}

export async function requestReturn(orderId: string, userId: string): Promise<void> {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(session);
      if (!order) throw new NotFoundError('Order not found');
      if (String(order.userId) !== userId) {
        throw new ForbiddenError('Order does not belong to user');
      }

      const previousStatus = order.status;
      transitionOrderStatus(order, ORDER_STATUS.RETURN_REQUESTED);
      await order.save({ session });

      await writeOrderStatusHistory({
        orderId: String(order._id),
        fromStatus: previousStatus,
        toStatus: order.status,
        triggeredBy: userId,
        trigger: 'USER_RETURN_REQUEST',
        session,
      });
    });
  } finally {
    session.endSession();
  }
}
