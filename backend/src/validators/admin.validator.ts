import { z } from 'zod';
import { ORDER_STATUS } from '../constants/order.constants.js';
import { USER_ROLES } from '../constants/auth.constants.js';
import { COUPON_TYPE } from '../constants/coupon.constants.js';

const adminReasonSchema = z.string().trim().min(10).max(500);
const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const adminMoneySchema = z
  .coerce
  .number()
  .finite()
  .min(0)
  .multipleOf(0.01);
const adminIntegerSchema = z.coerce.number().int().min(0);

const booleanFromQuery = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (value === true || value === 'true') {
    return true;
  }
  if (value === false || value === 'false') {
    return false;
  }
  return value;
}, z.boolean());

export const adminObjectIdParamSchema = z.object({
  userId: objectIdSchema.optional(),
  productId: objectIdSchema.optional(),
  orderId: objectIdSchema.optional(),
});

export const adminCouponIdParamSchema = z.object({
  couponId: objectIdSchema,
}).strict();

export const reconcilePaymentsSchema = z.object({
  staleMinutes: z.coerce.number().int().positive().max(1440).default(15),
}).strict();

export const reconcileShipmentsSchema = z.object({
  staleMinutes: z.coerce.number().int().positive().max(1440).default(30),
}).strict();

export const registerPendingUploadSchema = z
  .object({
    publicId: z.string().min(3),
    cloudName: z.string().min(2),
    folder: z.string().min(3),
    productId: z.string().regex(/^[a-f\d]{24}$/i),
    variantId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

export const commitPendingUploadsSchema = z
  .object({
    publicIds: z.array(z.string().min(3)).min(1).max(10),
  })
  .strict();

export const dashboardMetricsQuerySchema = z
  .object({
    period: z
      .enum(['today', 'weekly', 'monthly', '30d', 'all', 'custom'])
      .default('weekly'),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.period === 'custom' && (!value.dateFrom || !value.dateTo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'dateFrom and dateTo required for custom period',
      });
    }
    if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateFrom'],
        message: 'dateFrom cannot be after dateTo',
      });
    }
  });

export const listUsersQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().trim().min(2).max(120).optional(),
    status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
    role: z.enum(Object.values(USER_ROLES) as [string, ...string[]]).optional(),
  })
  .strict();

export const updateUserStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED']),
    reason: adminReasonSchema,
  })
  .strict();

export const updateUserRoleSchema = z
  .object({
    role: z.enum(Object.values(USER_ROLES) as [string, ...string[]]),
    subRole: z
      .enum([
        'SUPER_ADMIN',
        'OPERATIONS_ADMIN',
        'CATALOG_ADMIN',
        'CONTENT_MODERATOR',
      ])
      .optional(),
    reason: adminReasonSchema,
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.role === 'ADMIN' && !value.subRole) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['subRole'],
        message: 'subRole is required when promoting to ADMIN',
      });
    }
  });

export const listAdminProductsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().trim().min(2).max(120).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    isActive: booleanFromQuery.optional(),
    isArchived: booleanFromQuery.optional(),
  })
  .strict();

export const updateProductSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    slug: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().min(5).max(4000).optional(),
    category: z.string().trim().min(2).max(80).optional(),
    isActive: z.boolean().optional(),
    reason: adminReasonSchema,
  })
  .strict()
  .refine(
    (value) =>
      value.name !== undefined ||
      value.slug !== undefined ||
      value.description !== undefined ||
      value.category !== undefined ||
      value.isActive !== undefined,
    { message: 'At least one field must be provided' }
  );

export const archiveProductSchema = z
  .object({
    reason: adminReasonSchema,
  })
  .strict();

export const listAdminOrdersQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.enum(Object.values(ORDER_STATUS) as [string, ...string[]]).optional(),
    search: z.string().trim().min(2).max(120).optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateFrom'],
        message: 'dateFrom cannot be after dateTo',
      });
    }
  });

export const forceOrderStatusSchema = z
  .object({
    status: z.enum(Object.values(ORDER_STATUS) as [string, ...string[]]),
    reason: adminReasonSchema,
  })
  .strict();

export const listAdminInventoryQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    lowStockOnly: booleanFromQuery.optional(),
    search: z.string().trim().min(2).max(120).optional(),
  })
  .strict();

export const listAuditEventsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    eventType: z.string().trim().min(2).max(120).optional(),
    entityType: z.string().trim().min(2).max(120).optional(),
    actorId: z
      .string()
      .trim()
      .regex(/^[a-f\d]{24}$/i, 'actorId must be a valid 24-character hex ObjectId')
      .optional(),
    dateFrom: z.coerce.date().optional(),
    dateTo: z.coerce.date().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateFrom'],
        message: 'dateFrom cannot be after dateTo',
      });
    }
  });

export const listAdminCouponsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().trim().min(1).max(120).optional(),
    isActive: booleanFromQuery.optional(),
    type: z.enum(Object.values(COUPON_TYPE) as [string, ...string[]]).optional(),
  })
  .strict();

export const createAdminCouponSchema = z
  .object({
    code: z.string().trim().min(1).max(32),
    type: z.enum(Object.values(COUPON_TYPE) as [string, ...string[]]),
    value: adminMoneySchema,
    minOrderValue: adminMoneySchema.default(0),
    maxDiscountCap: adminMoneySchema.nullable().optional(),
    globalUsageLimit: adminIntegerSchema.nullable().optional(),
    perUserLimit: adminIntegerSchema.default(1),
    expiresAt: z.coerce.date().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (value.type === COUPON_TYPE.PERCENTAGE && value.value > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['value'],
        message: 'Percentage coupons cannot exceed 100%',
      });
    }

    if (value.expiresAt && value.expiresAt <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresAt'],
        message: 'Expiry must be in the future',
      });
    }
  });

export const updateAdminCouponSchema = z
  .object({
    value: adminMoneySchema.optional(),
    minOrderValue: adminMoneySchema.optional(),
    maxDiscountCap: adminMoneySchema.nullable().optional(),
    globalUsageLimit: adminIntegerSchema.nullable().optional(),
    perUserLimit: adminIntegerSchema.optional(),
    expiresAt: z.coerce.date().nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.value !== undefined ||
      value.minOrderValue !== undefined ||
      value.maxDiscountCap !== undefined ||
      value.globalUsageLimit !== undefined ||
      value.perUserLimit !== undefined ||
      value.expiresAt !== undefined ||
      value.isActive !== undefined,
    { message: 'At least one field must be provided' }
  )
  .superRefine((value, ctx) => {
    if (value.expiresAt && value.expiresAt <= new Date()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['expiresAt'],
        message: 'Expiry must be in the future',
      });
    }
  });

export type ReconcileInput = z.infer<typeof reconcilePaymentsSchema>;
export type RegisterPendingUploadInput = z.infer<typeof registerPendingUploadSchema>;
export type CommitPendingUploadsInput = z.infer<typeof commitPendingUploadsSchema>;
export type DashboardMetricsQuery = z.infer<typeof dashboardMetricsQuerySchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type UpdateUserStatusInput = z.infer<typeof updateUserStatusSchema>;
export type UpdateUserRoleInput = z.infer<typeof updateUserRoleSchema>;
export type ListAdminProductsQuery = z.infer<typeof listAdminProductsQuerySchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ArchiveProductInput = z.infer<typeof archiveProductSchema>;
export type ListAdminOrdersQuery = z.infer<typeof listAdminOrdersQuerySchema>;
export type ForceOrderStatusInput = z.infer<typeof forceOrderStatusSchema>;
export type ListAdminInventoryQuery = z.infer<typeof listAdminInventoryQuerySchema>;
export type ListAuditEventsQuery = z.infer<typeof listAuditEventsQuerySchema>;
export type ListAdminCouponsQuery = z.infer<typeof listAdminCouponsQuerySchema>;
export type CreateAdminCouponInput = z.infer<typeof createAdminCouponSchema>;
export type UpdateAdminCouponInput = z.infer<typeof updateAdminCouponSchema>;
