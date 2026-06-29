import mongoose, { Types, type ClientSession, type PipelineStage } from 'mongoose';
import {
  ORDER_ALLOWED_TRANSITIONS,
  ORDER_STATUS,
  type OrderStatus,
} from '../constants/order.constants.js';
import { COUPON_TYPE } from '../constants/coupon.constants.js';
import {
  ADMIN_SUB_ROLES,
  type AdminSubRole,
} from '../constants/rbac.constants.js';
import type { UserRole } from '../constants/auth.constants.js';
import { AdminProfileModel } from '../models/adminProfile.model.js';
import { AuditEventModel } from '../models/auditEvent.model.js';
import { CouponModel } from '../models/coupon.model.js';
import { InventoryModel } from '../models/inventory.model.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { PaymentModel } from '../models/payment.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductReviewModel } from '../models/productReview.model.js';
import { ProductVariantModel } from '../models/productVariant.model.js';
import { PendingUploadModel } from '../models/pendingUpload.model.js';
import { RefreshTokenModel } from '../models/refreshToken.model.js';
import { RefundModel } from '../models/refund.model.js';
import { ShipmentModel } from '../models/shipment.model.js';
import { UserModel } from '../models/user.model.js';
import type {
  CreateAdminCouponInput,
  DashboardMetricsQuery,
  ForceOrderStatusInput,
  ListAdminCouponsQuery,
  ListAdminInventoryQuery,
  ListAdminOrdersQuery,
  ListAdminProductsQuery,
  ListAuditEventsQuery,
  ListUsersQuery,
  RegisterPendingUploadInput,
  UpdateAdminCouponInput,
  UpdateProductInput,
  UpdateUserRoleInput,
  UpdateUserStatusInput,
} from '../validators/admin.validator.js';
import { hashString } from '../utils/crypto.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { assertTransition } from '../utils/stateMachine.js';
import { writeAuditEvent } from './audit.service.js';
import { reconcilePayments, reconcileShipments } from './reconciliation.service.js';
import { writeOrderStatusHistory } from './orderStatusHistory.service.js';

interface ReconcileInput {
  staleMinutes: number;
}

interface ListResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

type CouponType = (typeof COUPON_TYPE)[keyof typeof COUPON_TYPE];

interface AdminCouponView {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minOrderValue: number;
  maxDiscountCap: number | null;
  globalUsageLimit: number | null;
  perUserLimit: number;
  usageCount: number;
  isActive: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

function normalizeSlug(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < 10) {
    throw new ValidationError('reason must be at least 10 characters');
  }
  return trimmed;
}

function normalizeCouponCode(code: string): string {
  return code.trim().toUpperCase();
}

function toPaise(value: number): number {
  return Math.round(value * 100);
}

function toAdminMoney(value: number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }

  return Number((value / 100).toFixed(2));
}

function toBasisPoints(percent: number): number {
  return Math.round(percent * 100);
}

function toAdminPercent(basisPoints: number): number {
  return Number((basisPoints / 100).toFixed(2));
}

function toAdminCouponView(
  coupon: {
    _id: Types.ObjectId;
    code: string;
    type: CouponType;
    value: number;
    minOrderValue?: number | null;
    maxDiscountCap?: number | null;
    globalUsageLimit?: number | null;
    perUserLimit?: number | null;
    usageCount?: number | null;
    isActive: boolean;
    expiresAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }
): AdminCouponView {
  return {
    id: String(coupon._id),
    code: coupon.code,
    type: coupon.type,
    value:
      coupon.type === COUPON_TYPE.PERCENTAGE
        ? toAdminPercent(coupon.value)
        : Number((coupon.value / 100).toFixed(2)),
    minOrderValue: Number((((coupon.minOrderValue ?? 0) as number) / 100).toFixed(2)),
    maxDiscountCap: toAdminMoney(coupon.maxDiscountCap),
    globalUsageLimit: coupon.globalUsageLimit ?? null,
    perUserLimit: coupon.perUserLimit ?? 1,
    usageCount: coupon.usageCount ?? 0,
    isActive: coupon.isActive,
    expiresAt: coupon.expiresAt ?? null,
    createdAt: coupon.createdAt,
    updatedAt: coupon.updatedAt,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildPagination(total: number, page: number, limit: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

function resolveDashboardPeriod(query: DashboardMetricsQuery): {
  startDate: Date;
  endDate: Date;
  priorStart: Date;
  priorEnd: Date;
} {
  const now = new Date();
  let startDate: Date;
  let endDate: Date = now;

  switch (query.period) {
    case 'today':
      startDate = new Date(
        Date.UTC(
          now.getUTCFullYear(),
          now.getUTCMonth(),
          now.getUTCDate(),
          0,
          0,
          0,
          0
        )
      );
      break;
    case 'weekly':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'monthly':
      startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
      break;
    case '30d':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case 'all':
      startDate = new Date(0);
      break;
    case 'custom':
      startDate = query.dateFrom!;
      endDate = query.dateTo!;
      break;
    default: {
      const _exhaustive: never = query.period;
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }
  }

  if (query.period === 'all') {
    return { startDate, endDate, priorStart: new Date(0), priorEnd: new Date(0) };
  }

  const periodMs = Math.max(1, endDate.getTime() - startDate.getTime());
  const priorStart = new Date(startDate.getTime() - periodMs);
  const priorEnd = startDate;

  return { startDate, endDate, priorStart, priorEnd };
}

async function resolveActorSubRole(
  actorId: string,
  actorSubRole?: AdminSubRole
): Promise<AdminSubRole> {
  if (actorSubRole) {
    return actorSubRole;
  }

  const profile = await AdminProfileModel.findOne({ userId: actorId }).lean();
  if (!profile) {
    throw new ForbiddenError('No admin profile found');
  }
  return profile.subRole;
}

async function invalidateUserSessions(
  userId: Types.ObjectId,
  session: ClientSession
): Promise<void> {
  const now = new Date();
  await UserModel.updateOne(
    { _id: userId },
    { $inc: { sessionVersion: 1 } },
    { session }
  );
  await RefreshTokenModel.updateMany(
    { userId, isRevoked: false },
    { $set: { isRevoked: true, revokedAt: now } },
    { session }
  );
}

const FINANCIAL_TRANSITIONS: OrderStatus[] = [
  ORDER_STATUS.REFUND_INITIATED,
  ORDER_STATUS.REFUND_COMPLETED,
];

export async function runPaymentReconciliation(input: ReconcileInput): Promise<unknown> {
  return reconcilePayments(input.staleMinutes);
}

export async function runShipmentReconciliation(input: ReconcileInput): Promise<unknown> {
  return reconcileShipments(input.staleMinutes);
}

export async function getDashboardMetrics(
  query: DashboardMetricsQuery
): Promise<{
  revenue: number;
  revenueTrend: number | null;
  ordersInPeriod: number;
  pendingPaymentCount: number;
  stuckConfirmedOrdersCount: number;
  lowStockVariantCount: number;
  pendingReviewCount: number;
  stuckRefundCount: number;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    totalAmount: number;
    currency: string;
    createdAt: Date;
    userId: string;
    userEmail: string | null;
  }>;
}> {
  const { startDate, endDate, priorStart, priorEnd } = resolveDashboardPeriod(query);
  const confirmedStuckBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const refundStuckBefore = new Date(Date.now() - 48 * 60 * 60 * 1000);

  const [
    revenueAgg,
    revenuePriorAgg,
    ordersInPeriod,
    pendingPaymentCount,
    stuckConfirmedOrdersCount,
    lowStockVariantCount,
    pendingReviewCount,
    stuckRefundCount,
    recentOrders,
  ] = await Promise.all([
    OrderModel.aggregate<{ total: number }>([
      {
        $match: {
          status: ORDER_STATUS.DELIVERED,
          createdAt: { $gte: startDate, $lte: endDate },
        },
      },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    OrderModel.aggregate<{ total: number }>([
      {
        $match: {
          status: ORDER_STATUS.DELIVERED,
          createdAt: { $gte: priorStart, $lte: priorEnd },
        },
      },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } },
    ]),
    OrderModel.countDocuments({
      status: {
        $in: [
          ORDER_STATUS.CONFIRMED,
          ORDER_STATUS.PROCESSING,
          ORDER_STATUS.SHIPPED,
          ORDER_STATUS.DELIVERED,
        ],
      },
      createdAt: { $gte: startDate, $lte: endDate },
    }),
    OrderModel.countDocuments({ status: ORDER_STATUS.PENDING_PAYMENT }),
    OrderModel.countDocuments({
      status: ORDER_STATUS.CONFIRMED,
      updatedAt: { $lt: confirmedStuckBefore },
    }),
    InventoryModel.countDocuments({
      $expr: { $lte: ['$stock', '$lowStockThreshold'] },
    }),
    ProductReviewModel.countDocuments({ status: 'PENDING' }),
    OrderModel.countDocuments({
      status: ORDER_STATUS.REFUND_INITIATED,
      updatedAt: { $lt: refundStuckBefore },
    }),
    OrderModel.aggregate<{
      _id: Types.ObjectId;
      orderNumber: string;
      status: string;
      totalAmount: number;
      currency: string;
      createdAt: Date;
      userId: Types.ObjectId;
      userEmail: string | null;
    }>([
      { $sort: { createdAt: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: UserModel.collection.name,
          localField: 'userId',
          foreignField: '_id',
          as: 'user',
        },
      },
      {
        $project: {
          _id: 1,
          orderNumber: 1,
          status: 1,
          totalAmount: 1,
          currency: 1,
          createdAt: 1,
          userId: 1,
          userEmail: { $ifNull: [{ $first: '$user.email' }, null] },
        },
      },
    ]),
  ]);

  const revenue = revenueAgg[0]?.total ?? 0;
  const revenuePrior = revenuePriorAgg[0]?.total ?? 0;
  const revenueTrend: number | null =
    query.period === 'all'
      ? null
      : revenuePrior > 0
        ? Math.round(((revenue - revenuePrior) / revenuePrior) * 100)
        : null;

  return {
    revenue,
    revenueTrend,
    ordersInPeriod,
    pendingPaymentCount,
    stuckConfirmedOrdersCount,
    lowStockVariantCount,
    pendingReviewCount,
    stuckRefundCount,
    recentOrders: recentOrders.map((order) => ({
      id: String(order._id),
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: order.totalAmount,
      currency: order.currency,
      createdAt: order.createdAt,
      userId: String(order.userId),
      userEmail: order.userEmail ?? null,
    })),
  };
}

export async function listAdminUsers(query: ListUsersQuery): Promise<ListResponse<unknown>> {
  const skip = (query.page - 1) * query.limit;
  const filter: Record<string, unknown> = {};

  if (query.status) {
    filter.status = query.status;
  }
  if (query.role) {
    filter.role = query.role;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ email: regex }, { fullName: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .select(
        '_id email fullName role status isEmailVerified isPhoneVerified createdAt'
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: items.map((user) => ({
      id: String(user._id),
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      status: user.status,
      isEmailVerified: user.isEmailVerified,
      isPhoneVerified: user.isPhoneVerified,
      createdAt: user.createdAt,
    })),
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function getAdminUser(userId: string): Promise<unknown> {
  const user = await UserModel.findById(userId)
    .select('-passwordHash -googleSub')
    .lean();
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const recentOrders = await OrderModel.find({ userId: user._id })
    .sort({ createdAt: -1 })
    .limit(5)
    .select('orderNumber status totalAmount currency createdAt')
    .lean();

  const adminProfile =
    user.role === 'ADMIN'
      ? await AdminProfileModel.findOne({ userId: user._id })
          .select('subRole')
          .lean()
      : null;

  return {
    user: {
      ...user,
      id: String(user._id),
      adminSubRole: adminProfile?.subRole ?? null,
    },
    recentOrders: recentOrders.map((order) => ({
      ...order,
      id: String(order._id),
    })),
  };
}

export async function updateUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
  actorId: string,
  actorSubRole?: AdminSubRole
): Promise<unknown> {
  if (userId === actorId) {
    throw new ValidationError('Cannot change your own status');
  }

  const resolvedSubRole = await resolveActorSubRole(actorId, actorSubRole);

  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const user = await UserModel.findById(userId)
        .select('_id role status sessionVersion')
        .session(session);
      if (!user) {
        throw new NotFoundError('User not found');
      }

      if (user.role === 'ADMIN' && resolvedSubRole !== ADMIN_SUB_ROLES.SUPER_ADMIN) {
        throw new ValidationError('Only SUPER_ADMIN can modify admin status');
      }

      user.status = input.status;
      await user.save({ session });
      await invalidateUserSessions(user._id, session);

      const reason = normalizeReason(input.reason);
      await writeAuditEvent(
        {
          eventType: 'USER_STATUS_CHANGED',
          actorId,
          entityType: 'USER',
          entityId: String(user._id),
          payloadHash: hashString(
            JSON.stringify({
              status: user.status,
            })
          ),
          metadata: {
            reason,
            status: user.status,
          },
        },
        session
      );

      return {
        id: String(user._id),
        status: user.status,
      };
    });

    if (!result) {
      throw new ValidationError('User status update failed');
    }

    return result;
  } finally {
    await session.endSession();
  }
}

export async function updateUserRole(
  userId: string,
  input: UpdateUserRoleInput,
  actorId: string
): Promise<unknown> {
  if (userId === actorId) {
    throw new ValidationError('Cannot change your own role');
  }

  const resolvedSubRole = await resolveActorSubRole(actorId);

  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const user = await UserModel.findById(userId)
        .select('_id role sessionVersion')
        .session(session);
      if (!user) {
        throw new NotFoundError('User not found');
      }

      if (input.role === 'ADMIN' && resolvedSubRole !== ADMIN_SUB_ROLES.SUPER_ADMIN) {
        throw new ForbiddenError('Only SUPER_ADMIN can promote users to ADMIN role');
      }
      if (user.role === 'ADMIN' && resolvedSubRole !== ADMIN_SUB_ROLES.SUPER_ADMIN) {
        throw new ForbiddenError('Only SUPER_ADMIN can demote existing admins');
      }

      if (input.role === 'ADMIN') {
        await AdminProfileModel.updateOne(
          { userId: user._id },
          {
            $set: {
              subRole: (input.subRole as AdminSubRole) ?? ADMIN_SUB_ROLES.OPERATIONS_ADMIN,
              grantedBy: new Types.ObjectId(actorId),
              grantedAt: new Date(),
            },
          },
          { upsert: true, session }
        );
      } else {
        await AdminProfileModel.deleteOne({ userId: user._id }, { session });
      }

      const nextRole = input.role as UserRole;
      user.role = nextRole;
      await user.save({ session });
      await invalidateUserSessions(user._id, session);

      const reason = normalizeReason(input.reason);
      await writeAuditEvent(
        {
          eventType: 'USER_ROLE_CHANGED',
          actorId,
          entityType: 'USER',
          entityId: String(user._id),
          payloadHash: hashString(
            JSON.stringify({
              role: user.role,
            })
          ),
          metadata: {
            reason,
            role: user.role,
          },
        },
        session
      );

      return {
        id: String(user._id),
        role: user.role,
      };
    });

    if (!result) {
      throw new ValidationError('User role update failed');
    }

    return result;
  } finally {
    await session.endSession();
  }
}

export async function listAdminProducts(
  query: ListAdminProductsQuery
): Promise<ListResponse<unknown>> {
  const skip = (query.page - 1) * query.limit;
  const matchStage: Record<string, unknown> = {};

  if (query.category) {
    matchStage.category = query.category.trim();
  }
  if (query.isActive !== undefined) {
    matchStage.isActive = query.isActive;
  }
  if (query.isArchived !== undefined) {
    matchStage.isArchived = query.isArchived;
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    matchStage.$or = [{ name: regex }, { slug: regex }];
  }

  const productVariantCollection = ProductVariantModel.collection.name;
  const inventoryCollection = InventoryModel.collection.name;

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    {
      $lookup: {
        from: productVariantCollection,
        let: { productId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$productId', '$$productId'] } } },
          {
            $lookup: {
              from: inventoryCollection,
              localField: '_id',
              foreignField: 'variantId',
              as: 'inventory',
            },
          },
          {
            $addFields: {
              stockQty: { $ifNull: [{ $first: '$inventory.stock' }, 0] },
            },
          },
          {
            $group: {
              _id: null,
              variantCount: { $sum: 1 },
              totalStock: { $sum: '$stockQty' },
            },
          },
        ],
        as: 'variantStats',
      },
    },
    {
      $addFields: {
        variantCount: { $ifNull: [{ $first: '$variantStats.variantCount' }, 0] },
        totalStock: { $ifNull: [{ $first: '$variantStats.totalStock' }, 0] },
      },
    },
    {
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        category: 1,
        isActive: 1,
        isArchived: 1,
        createdAt: 1,
        variantCount: 1,
        totalStock: 1,
      },
    },
    { $sort: { createdAt: -1, _id: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await ProductModel.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      name: string;
      slug: string;
      category: string;
      isActive: boolean;
      isArchived: boolean;
      createdAt: Date;
      variantCount: number;
      totalStock: number;
    }>;
    meta: Array<{ total: number }>;
  }>(pipeline);

  const total = result?.meta[0]?.total ?? 0;
  const items = (result?.items ?? []).map((item) => ({
    id: String(item._id),
    name: item.name,
    slug: item.slug,
    category: item.category,
    isActive: item.isActive,
    isArchived: item.isArchived,
    createdAt: item.createdAt,
    variantCount: item.variantCount,
    totalStock: item.totalStock,
  }));

  return {
    items,
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function getAdminProduct(productId: string): Promise<unknown> {
  if (!Types.ObjectId.isValid(productId)) {
    throw new ValidationError('Product identifier is invalid');
  }

  const product = await ProductModel.findById(productId).lean();
  if (!product) {
    throw new NotFoundError('Product not found');
  }

  const variants = await ProductVariantModel.aggregate<{
    _id: Types.ObjectId;
    sku: string;
    size: string;
    color: string;
    price: number;
    salePrice?: number | null;
    isActive: boolean;
    thumbnailUrl: string;
    images: unknown[];
    inventoryStock: number;
    lowStockThreshold: number;
  }>([
    { $match: { productId: new Types.ObjectId(productId) } },
    {
      $lookup: {
        from: InventoryModel.collection.name,
        localField: '_id',
        foreignField: 'variantId',
        as: 'inventory',
      },
    },
    {
      $addFields: {
        inventoryStock: { $ifNull: [{ $first: '$inventory.stock' }, 0] },
        lowStockThreshold: {
          $ifNull: [{ $first: '$inventory.lowStockThreshold' }, 0],
        },
      },
    },
    { $project: { inventory: 0 } },
    { $sort: { createdAt: 1 } },
  ]);

  return {
    product: {
      ...product,
      id: String(product._id),
    },
    variants: variants.map((variant) => ({
      ...variant,
      id: String(variant._id),
      salePrice: variant.salePrice ?? null,
    })),
  };
}

export async function updateProduct(
  productId: string,
  input: UpdateProductInput,
  actorId: string
): Promise<unknown> {
  const product = await ProductModel.findById(productId);
  if (!product) {
    throw new NotFoundError('Product not found');
  }
  if (product.isArchived) {
    throw new ConflictError('Archived products cannot be updated');
  }

  if (input.name !== undefined) {
    product.name = input.name.trim();
  }
  if (input.slug !== undefined) {
    product.slug = normalizeSlug(input.slug);
  }
  if (input.description !== undefined) {
    product.description = input.description.trim();
  }
  if (input.category !== undefined) {
    product.category = input.category.trim();
  }
  if (input.isActive !== undefined) {
    if (input.isActive === true) {
      const hasActiveVariant = await ProductVariantModel.exists({
        productId: product._id,
        isActive: true,
      });
      if (!hasActiveVariant) {
        throw new ValidationError(
          'Cannot activate product: no active variants exist. Add and activate a variant first.'
        );
      }
    }
    product.isActive = input.isActive;
  }

  await product.save();

  const reason = normalizeReason(input.reason);
  await writeAuditEvent({
    eventType: 'ADMIN_PRODUCT_UPDATED',
    actorId,
    entityType: 'PRODUCT',
    entityId: String(product._id),
    payloadHash: hashString(
      JSON.stringify({
        name: product.name,
        slug: product.slug,
        category: product.category,
      })
    ),
    metadata: { reason },
  });

  return {
    ...product.toObject(),
    id: String(product._id),
  };
}

export async function archiveProduct(
  productId: string,
  reason: string,
  actorId: string
): Promise<unknown> {
  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const product = await ProductModel.findById(productId)
        .select('_id isArchived')
        .session(session)
        .lean();
      if (!product) {
        throw new NotFoundError('Product not found');
      }

      await ProductModel.updateOne(
        { _id: product._id },
        { $set: { isArchived: true, isActive: false } },
        { session }
      );
      await ProductVariantModel.updateMany(
        { productId: product._id },
        { $set: { isActive: false } },
        { session }
      );

      const normalizedReason = normalizeReason(reason);
      await writeAuditEvent(
        {
          eventType: 'ADMIN_PRODUCT_ARCHIVED',
          actorId,
          entityType: 'PRODUCT',
          entityId: String(product._id),
          payloadHash: hashString(
            JSON.stringify({
              archived: true,
            })
          ),
          metadata: { reason: normalizedReason },
        },
        session
      );

      return { id: String(product._id), archived: true };
    });

    if (!result) {
      throw new ValidationError('Product archive failed');
    }

    return result;
  } finally {
    await session.endSession();
  }
}

export async function listAdminOrders(
  query: ListAdminOrdersQuery
): Promise<ListResponse<unknown>> {
  const skip = (query.page - 1) * query.limit;
  const matchStage: Record<string, unknown> = {};
  let searchMatch: Record<string, unknown> | null = null;

  if (query.status) {
    matchStage.status = query.status;
  }
  if (query.search) {
    const trimmed = query.search.trim();
    const orFilters: Record<string, unknown>[] = [
      { orderNumber: trimmed },
      { userEmail: new RegExp(escapeRegex(trimmed), 'i') },
      { userPhone: new RegExp(escapeRegex(trimmed), 'i') },
    ];
    if (Types.ObjectId.isValid(trimmed)) {
      orFilters.push({ userId: new Types.ObjectId(trimmed) });
    }
    searchMatch = { $or: orFilters };
  }
  if (query.dateFrom || query.dateTo) {
    matchStage.createdAt = {
      ...(query.dateFrom ? { $gte: query.dateFrom } : {}),
      ...(query.dateTo ? { $lte: query.dateTo } : {}),
    };
  }

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    {
      $lookup: {
        from: UserModel.collection.name,
        localField: 'userId',
        foreignField: '_id',
        as: 'user',
      },
    },
    {
      $addFields: {
        userEmail: { $ifNull: [{ $first: '$user.email' }, null] },
        userPhone: { $ifNull: [{ $first: '$user.phone' }, null] },
      },
    },
    ...(searchMatch ? [{ $match: searchMatch }] : []),
    {
      $project: {
        _id: 1,
        orderNumber: 1,
        status: 1,
        totalAmount: 1,
        currency: 1,
        createdAt: 1,
        userId: 1,
        userEmail: 1,
      },
    },
    { $sort: { createdAt: -1, _id: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await OrderModel.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      orderNumber: string;
      status: string;
      totalAmount: number;
      currency: string;
      createdAt: Date;
      userId: Types.ObjectId;
      userEmail: string | null;
    }>;
    meta: Array<{ total: number }>;
  }>(pipeline);

  const total = result?.meta[0]?.total ?? 0;
  const items = (result?.items ?? []).map((item) => ({
    id: String(item._id),
    orderNumber: item.orderNumber,
    status: item.status,
    totalAmount: item.totalAmount,
    currency: item.currency,
    createdAt: item.createdAt,
    userId: String(item.userId),
    userEmail: item.userEmail,
  }));

  return {
    items,
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function getAdminOrder(orderId: string): Promise<unknown> {
  const order = await OrderModel.findById(orderId).lean();
  if (!order) {
    throw new NotFoundError('Order not found');
  }

  const [items, payment, shipment, refund] = await Promise.all([
    OrderItemModel.find({ orderId: order._id }).lean(),
    PaymentModel.findOne({ orderId: order._id }).lean(),
    ShipmentModel.findOne({ orderId: order._id }).lean(),
    RefundModel.findOne({ orderId: order._id }).lean(),
  ]);

  return {
    order: { ...order, id: String(order._id) },
    items: items.map((item) => ({ ...item, id: String(item._id) })),
    payment: payment ? { ...payment, id: String(payment._id) } : null,
    shipment: shipment ? { ...shipment, id: String(shipment._id) } : null,
    refund: refund ? { ...refund, id: String(refund._id) } : null,
  };
}

export async function forceOrderStatus(
  orderId: string,
  input: ForceOrderStatusInput,
  actorId: string
): Promise<unknown> {
  const resolvedSubRole = await resolveActorSubRole(actorId);
  const nextStatus = input.status as OrderStatus;
  if (
    FINANCIAL_TRANSITIONS.includes(nextStatus) &&
    resolvedSubRole !== ADMIN_SUB_ROLES.SUPER_ADMIN
  ) {
    throw new ForbiddenError(`Only SUPER_ADMIN can force order to ${input.status}`);
  }

  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const order = await OrderModel.findById(orderId).session(session);
      if (!order) {
        throw new NotFoundError('Order not found');
      }

      assertTransition(order.status, nextStatus, ORDER_ALLOWED_TRANSITIONS, 'order');
      const previousStatus = order.status;
      order.status = nextStatus;
      await order.save({ session });

      const reason = normalizeReason(input.reason);
      await writeOrderStatusHistory({
        orderId: String(order._id),
        fromStatus: previousStatus,
        toStatus: order.status,
        triggeredBy: actorId,
        trigger: 'ADMIN_OVERRIDE',
        metadata: { reason },
        session,
      });
      await writeAuditEvent(
        {
          eventType: 'ADMIN_ORDER_STATUS_OVERRIDDEN',
          actorId,
          entityType: 'ORDER',
          entityId: String(order._id),
          payloadHash: hashString(
            JSON.stringify({
              previousStatus,
              newStatus: nextStatus,
            })
          ),
          metadata: {
            reason,
            previousStatus,
            newStatus: nextStatus,
          },
        },
        session
      );

      return { id: String(order._id), status: order.status };
    });

    if (!result) {
      throw new ValidationError('Order status update failed');
    }

    return result;
  } finally {
    await session.endSession();
  }
}

export async function listAdminInventory(
  query: ListAdminInventoryQuery
): Promise<ListResponse<unknown>> {
  const skip = (query.page - 1) * query.limit;
  const preMatchStage: Record<string, unknown> = {};
  const postMatchStage: Record<string, unknown> = {};

  if (query.lowStockOnly) {
    preMatchStage.$expr = { $lte: ['$stock', '$lowStockThreshold'] };
  }
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    postMatchStage.$or = [{ sku: regex }, { productName: regex }];
  }

  const pipeline: PipelineStage[] = [
    ...(Object.keys(preMatchStage).length > 0 ? [{ $match: preMatchStage }] : []),
    {
      $lookup: {
        from: ProductVariantModel.collection.name,
        localField: 'variantId',
        foreignField: '_id',
        as: 'variant',
      },
    },
    { $unwind: '$variant' },
    {
      $lookup: {
        from: ProductModel.collection.name,
        localField: 'variant.productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $addFields: {
        sku: '$variant.sku',
        size: '$variant.size',
        color: '$variant.color',
        isActive: '$variant.isActive',
        productName: '$product.name',
      },
    },
    ...(Object.keys(postMatchStage).length > 0 ? [{ $match: postMatchStage }] : []),
    {
      $project: {
        _id: 1,
        variantId: 1,
        stock: 1,
        lowStockThreshold: 1,
        sku: 1,
        size: 1,
        color: 1,
        isActive: 1,
        productName: 1,
        createdAt: 1,
        updatedAt: 1,
      },
    },
    { $sort: { productName: 1, sku: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: query.limit }],
        meta: [{ $count: 'total' }],
      },
    },
  ];

  const [result] = await InventoryModel.aggregate<{
    items: Array<{
      _id: Types.ObjectId;
      variantId: Types.ObjectId;
      stock: number;
      lowStockThreshold: number;
      sku: string;
      size: string;
      color: string;
      isActive: boolean;
      productName: string;
      createdAt: Date;
      updatedAt: Date;
    }>;
    meta: Array<{ total: number }>;
  }>(pipeline);

  const total = result?.meta[0]?.total ?? 0;
  const items = (result?.items ?? []).map((item) => ({
    id: String(item._id),
    variantId: String(item.variantId),
    stock: item.stock,
    lowStockThreshold: item.lowStockThreshold,
    sku: item.sku,
    size: item.size,
    color: item.color,
    isActive: item.isActive,
    productName: item.productName,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));

  return {
    items,
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function listAuditEvents(
  query: ListAuditEventsQuery
): Promise<ListResponse<unknown>> {
  const skip = (query.page - 1) * query.limit;
  const filter: Record<string, unknown> = {};

  if (query.eventType) {
    filter.eventType = query.eventType;
  }
  if (query.entityType) {
    filter.entityType = query.entityType;
  }
  if (query.actorId) {
    filter.actorId = query.actorId;
  }
  if (query.dateFrom || query.dateTo) {
    filter.createdAt = {
      ...(query.dateFrom ? { $gte: query.dateFrom } : {}),
      ...(query.dateTo ? { $lte: query.dateTo } : {}),
    };
  }

  const [items, total] = await Promise.all([
    AuditEventModel.aggregate<{
      _id: Types.ObjectId;
      actorId: string;
      eventType: string;
      entityType: string;
      entityId: string;
      payloadHash: string;
      metadata: Record<string, unknown>;
      createdAt: Date;
      actorEmail?: string | null;
      actorName?: string | null;
    }>([
      { $match: filter },
      {
        $lookup: {
          from: UserModel.collection.name,
          let: { actorId: { $toObjectId: '$actorId' } },
          pipeline: [
            { $match: { $expr: { $eq: ['$_id', '$$actorId'] } } },
            { $project: { email: 1, fullName: 1 } },
          ],
          as: 'actor',
        },
      },
      {
        $addFields: {
          actorEmail: { $ifNull: [{ $first: '$actor.email' }, null] },
          actorName: { $ifNull: [{ $first: '$actor.fullName' }, null] },
        },
      },
      { $sort: { createdAt: -1 } },
      { $skip: skip },
      { $limit: query.limit },
    ]),
    AuditEventModel.countDocuments(filter),
  ]);

  return {
    items: items.map((event) => ({
      ...event,
      id: String(event._id),
      actorEmail: event.actorEmail ?? null,
      actorName: event.actorName ?? null,
    })),
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function listAdminCoupons(
  query: ListAdminCouponsQuery
): Promise<ListResponse<AdminCouponView>> {
  const skip = (query.page - 1) * query.limit;
  const filter: Record<string, unknown> = {};

  if (query.search) {
    filter.code = new RegExp(escapeRegex(normalizeCouponCode(query.search)), 'i');
  }
  if (query.type) {
    filter.type = query.type;
  }
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive;
  }

  const [items, total] = await Promise.all([
    CouponModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    CouponModel.countDocuments(filter),
  ]);

  return {
    items: items.map((coupon) => toAdminCouponView(coupon as never)),
    pagination: buildPagination(total, query.page, query.limit),
  };
}

export async function createAdminCoupon(
  input: CreateAdminCouponInput,
  actorId: string
): Promise<AdminCouponView> {
  const coupon = await CouponModel.create({
    code: normalizeCouponCode(input.code),
    type: input.type,
    value:
      input.type === COUPON_TYPE.PERCENTAGE
        ? toBasisPoints(input.value)
        : toPaise(input.value),
    minOrderValue: toPaise(input.minOrderValue ?? 0),
    maxDiscountCap:
      input.maxDiscountCap === null || input.maxDiscountCap === undefined
        ? null
        : toPaise(input.maxDiscountCap),
    globalUsageLimit: input.globalUsageLimit ?? null,
    perUserLimit: input.perUserLimit,
    expiresAt: input.expiresAt ?? null,
    isActive: input.isActive,
  });

  await writeAuditEvent({
    eventType: 'ADMIN_COUPON_CREATED',
    actorId,
    entityType: 'COUPON',
    entityId: String(coupon._id),
    payloadHash: hashString(
      JSON.stringify({
        code: coupon.code,
        type: coupon.type,
      })
    ),
    metadata: {
      code: coupon.code,
      type: coupon.type,
      usageCount: coupon.usageCount,
    },
  });

  return toAdminCouponView(coupon.toObject() as never);
}

export async function updateAdminCoupon(
  couponId: string,
  input: UpdateAdminCouponInput,
  actorId: string
): Promise<AdminCouponView> {
  const coupon = await CouponModel.findById(couponId);
  if (!coupon) {
    throw new NotFoundError('Coupon not found');
  }

  const hasRestrictedMutation =
    input.value !== undefined ||
    input.minOrderValue !== undefined ||
    input.maxDiscountCap !== undefined ||
    input.globalUsageLimit !== undefined ||
    input.perUserLimit !== undefined;

  if (coupon.usageCount > 0 && hasRestrictedMutation) {
    throw new ConflictError(
      'Only active state and expiry can be changed after the coupon has been used'
    );
  }

  if (input.value !== undefined) {
    coupon.value =
      coupon.type === COUPON_TYPE.PERCENTAGE
        ? toBasisPoints(input.value)
        : toPaise(input.value);
  }
  if (input.minOrderValue !== undefined) {
    coupon.minOrderValue = toPaise(input.minOrderValue);
  }
  if (input.maxDiscountCap !== undefined) {
    coupon.maxDiscountCap =
      input.maxDiscountCap === null ? null : toPaise(input.maxDiscountCap);
  }
  if (input.globalUsageLimit !== undefined) {
    coupon.globalUsageLimit = input.globalUsageLimit;
  }
  if (input.perUserLimit !== undefined) {
    coupon.perUserLimit = input.perUserLimit;
  }
  if (input.expiresAt !== undefined) {
    coupon.expiresAt = input.expiresAt;
  }
  if (input.isActive !== undefined) {
    coupon.isActive = input.isActive;
  }

  await coupon.save();

  await writeAuditEvent({
    eventType: 'ADMIN_COUPON_UPDATED',
    actorId,
    entityType: 'COUPON',
    entityId: String(coupon._id),
    payloadHash: hashString(
      JSON.stringify({
        code: coupon.code,
        updatedAt: coupon.updatedAt?.toISOString() ?? new Date().toISOString(),
      })
    ),
    metadata: {
      code: coupon.code,
      usageCount: coupon.usageCount,
      ...(input.isActive !== undefined ? { isActive: coupon.isActive } : {}),
      ...(input.expiresAt !== undefined ? { expiresAt: coupon.expiresAt?.toISOString() ?? null } : {}),
    },
  });

  return toAdminCouponView(coupon.toObject() as never);
}

export async function registerPendingUpload(
  input: RegisterPendingUploadInput,
  actorId: string
): Promise<{ id: string }> {
  const doc = await PendingUploadModel.create({
    publicId: input.publicId,
    cloudName: input.cloudName,
    folder: input.folder,
    productId: new Types.ObjectId(input.productId),
    variantId: input.variantId,
    uploadedBy: actorId,
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  return { id: String(doc._id) };
}

export async function commitPendingUploads(
  publicIds: string[],
  actorId: string
): Promise<void> {
  await PendingUploadModel.updateMany(
    { publicId: { $in: publicIds }, uploadedBy: actorId, status: 'PENDING' },
    { $set: { status: 'COMMITTED' } }
  );
}
