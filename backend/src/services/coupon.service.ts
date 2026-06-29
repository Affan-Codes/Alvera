import { Types, type ClientSession } from 'mongoose';
import { env } from '../config/env.js';
import { COUPON_TYPE } from '../constants/coupon.constants.js';
import { CouponRedemptionCounterModel } from '../models/couponRedemptionCounter.model.js';
import { CouponModel, type CouponDocument } from '../models/coupon.model.js';
import { CouponUsageModel } from '../models/couponUsage.model.js';
import { OrderModel } from '../models/order.model.js';
import { validateCart } from './cart.service.js';
import { computeShippingPaise, computeTaxPaise } from '../utils/money.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../utils/errors.js';
import type { ValidateCouponInput } from '../validators/coupon.validator.js';

const ORDER_CURRENCY = 'INR';
type CouponRecord = CouponDocument & { _id: Types.ObjectId };

export interface CouponSnapshot {
  code: string;
  type: (typeof COUPON_TYPE)[keyof typeof COUPON_TYPE];
  value: number;
  minOrderValue: number;
  maxDiscountCap: number | null;
  globalUsageLimit: number | null;
  perUserLimit: number;
  expiresAt: Date | null;
}

export interface CouponPreviewResult {
  couponCode: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

function getPerUserLimit(coupon: Pick<CouponDocument, 'perUserLimit'>): number {
  return coupon.perUserLimit ?? 1;
}

function normalizeCouponCode(couponCode: string): string {
  return couponCode.trim().toUpperCase();
}

async function findCouponByCode(
  normalizedCode: string,
  session?: ClientSession
): Promise<CouponRecord | null> {
  const query = CouponModel.findOne({ code: normalizedCode });
  if (session) {
    query.session(session);
  }

  return query.lean();
}

function assertCouponEligibility(
  coupon: CouponRecord | null,
  subtotal: number,
  now: Date
): asserts coupon is CouponRecord {
  if (!coupon || !coupon.isActive) {
    throw new ValidationError('Invalid or inactive coupon');
  }

  if (coupon.expiresAt && coupon.expiresAt <= now) {
    throw new ValidationError('Coupon has expired');
  }

  if (subtotal < (coupon.minOrderValue ?? 0)) {
    throw new ValidationError('Order does not meet coupon minimum value');
  }
}

function calculateDiscountAmount(
  coupon: Pick<CouponDocument, 'type' | 'value' | 'maxDiscountCap'>,
  subtotal: number
): number {
  let discountAmount = 0;

  if (coupon.type === COUPON_TYPE.FLAT) {
    discountAmount = coupon.value;
  } else if (coupon.type === COUPON_TYPE.PERCENTAGE) {
    discountAmount = Math.round(subtotal * (coupon.value / 10000));
  } else {
    throw new ValidationError('Unsupported coupon type');
  }

  if (coupon.maxDiscountCap !== null && coupon.maxDiscountCap !== undefined) {
    discountAmount = Math.min(discountAmount, coupon.maxDiscountCap);
  }

  return discountAmount;
}

function buildCouponSnapshot(
  coupon: Pick<
    CouponDocument,
    'code' | 'type' | 'value' | 'minOrderValue' | 'maxDiscountCap' | 'globalUsageLimit' | 'perUserLimit' | 'expiresAt'
  >
): CouponSnapshot {
  return {
    code: coupon.code,
    type: coupon.type as CouponSnapshot['type'],
    value: coupon.value,
    minOrderValue: coupon.minOrderValue ?? 0,
    maxDiscountCap: coupon.maxDiscountCap ?? null,
    globalUsageLimit: coupon.globalUsageLimit ?? null,
    perUserLimit: getPerUserLimit(coupon),
    expiresAt: coupon.expiresAt ?? null,
  };
}

async function insertCouponUsageMarker(
  couponId: CouponRecord['_id'],
  userId: string,
  orderId: string,
  session: ClientSession
): Promise<boolean> {
  try {
    await CouponUsageModel.create([{ couponId, userId, orderId }], { session });
    return true;
  } catch (error: unknown) {
    if (isDuplicateKeyError(error)) {
      return false;
    }

    throw error;
  }
}

async function reservePerUserUsage(
  couponId: CouponRecord['_id'],
  userId: string,
  perUserLimit: number,
  session: ClientSession
): Promise<void> {
  if (perUserLimit === 0) {
    return;
  }

  const updatedCounter = await CouponRedemptionCounterModel.updateOne(
    { couponId, userId, usageCount: { $lt: perUserLimit } },
    { $inc: { usageCount: 1 } },
    { session }
  );

  if (updatedCounter.modifiedCount === 1) {
    return;
  }

  const existingCounterQuery = CouponRedemptionCounterModel.findOne({ couponId, userId }).select(
    'usageCount'
  );
  existingCounterQuery.session(session);
  const existingCounter = await existingCounterQuery.lean();

  if (existingCounter) {
    throw new ConflictError('Coupon usage limit reached for this user');
  }

  const usageCount = await CouponUsageModel.countDocuments({ couponId, userId }).session(session);
  if (usageCount > perUserLimit) {
    throw new ConflictError('Coupon usage limit reached for this user');
  }

  try {
    await CouponRedemptionCounterModel.create([{ couponId, userId, usageCount }], { session });
    return;
  } catch (error: unknown) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
  }

  const retriedCounter = await CouponRedemptionCounterModel.updateOne(
    { couponId, userId, usageCount: { $lt: perUserLimit } },
    { $inc: { usageCount: 1 } },
    { session }
  );

  if (retriedCounter.modifiedCount !== 1) {
    throw new ConflictError('Coupon usage limit reached for this user');
  }
}

async function reserveGlobalUsage(
  coupon: Pick<CouponRecord, '_id' | 'globalUsageLimit'>,
  session: ClientSession
): Promise<void> {
  if (coupon.globalUsageLimit !== null && coupon.globalUsageLimit !== undefined) {
    const usageUpdate = await CouponModel.updateOne(
      { _id: coupon._id, usageCount: { $lt: coupon.globalUsageLimit } },
      { $inc: { usageCount: 1 } },
      { session }
    );

    if (usageUpdate.modifiedCount !== 1) {
      throw new ConflictError('Coupon usage limit exceeded');
    }

    return;
  }

  await CouponModel.updateOne({ _id: coupon._id }, { $inc: { usageCount: 1 } }, { session });
}

async function loadPerUserUsageCount(
  couponId: CouponRecord['_id'],
  userId: string
): Promise<number> {
  const counter = await CouponRedemptionCounterModel.findOne({ couponId, userId })
    .select('usageCount')
    .lean();

  if (counter) {
    return counter.usageCount;
  }

  return CouponUsageModel.countDocuments({ couponId, userId });
}

export async function previewCoupon(
  userId: string,
  input: ValidateCouponInput
): Promise<CouponPreviewResult> {
  const cart = await validateCart({ items: input.items });

  if (cart.removedItems.length > 0) {
    throw new ValidationError('Cart contains unavailable items', {
      removedItems: cart.removedItems,
    });
  }

  if (cart.items.length === 0) {
    throw new ValidationError('Cart does not contain any available items');
  }

  const normalizedCode = normalizeCouponCode(input.couponCode);
  const now = new Date();
  const subtotal = cart.summary.subtotalPaise;
  const coupon = await findCouponByCode(normalizedCode);

  assertCouponEligibility(coupon, subtotal, now);

  const perUserLimit = getPerUserLimit(coupon);
  if (perUserLimit > 0) {
    const perUserUsageCount = await loadPerUserUsageCount(coupon._id, userId);
    if (perUserUsageCount >= perUserLimit) {
      throw new ConflictError('Coupon usage limit reached for this user');
    }
  }

  if (
    coupon.globalUsageLimit !== null &&
    coupon.globalUsageLimit !== undefined &&
    coupon.usageCount >= coupon.globalUsageLimit
  ) {
    throw new ConflictError('Coupon usage limit exceeded');
  }

  const taxAmount = computeTaxPaise(subtotal, env.ORDER_TAX_RATE);
  const shippingAmount = computeShippingPaise(
    subtotal,
    env.ORDER_FREE_SHIPPING_THRESHOLD,
    env.ORDER_FLAT_SHIPPING_FEE
  );
  const discountAmount = calculateDiscountAmount(coupon, subtotal);
  const totalAmount = Math.max(0, subtotal + taxAmount + shippingAmount - discountAmount);

  return {
    couponCode: coupon.code,
    discountAmount,
    subtotal,
    taxAmount,
    shippingAmount,
    totalAmount,
    currency: ORDER_CURRENCY,
  };
}

export async function validateAndApplyCoupon(
  userId: string,
  orderId: string,
  couponCode: string,
  session: ClientSession
): Promise<{ discountAmount: number; couponSnapshot: CouponSnapshot }> {
  const normalizedCode = normalizeCouponCode(couponCode);
  const now = new Date();

  const orderQuery = OrderModel.findById(orderId).select('_id userId subtotal');
  orderQuery.session(session);
  const order = await orderQuery.lean();

  if (!order) {
    throw new NotFoundError('Order not found for coupon');
  }

  if (String(order.userId) !== userId) {
    throw new ForbiddenError('Coupon order ownership mismatch');
  }

  const coupon = await findCouponByCode(normalizedCode, session);

  assertCouponEligibility(coupon, order.subtotal, now);

  const usageMarkerCreated = await insertCouponUsageMarker(coupon._id, userId, orderId, session);
  if (usageMarkerCreated) {
    await reservePerUserUsage(coupon._id, userId, getPerUserLimit(coupon), session);
    await reserveGlobalUsage(coupon, session);
  }

  return {
    discountAmount: calculateDiscountAmount(coupon, order.subtotal),
    couponSnapshot: buildCouponSnapshot(coupon),
  };
}
