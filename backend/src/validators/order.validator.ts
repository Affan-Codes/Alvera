import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;
const positiveIntegerSchema = z.coerce.number().int().min(1);

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
        quantity: z.number().int().positive().max(20),
      }).strict()
    )
    .min(1),
  addressId: z.string().regex(objectIdRegex, 'Invalid address identifier'),
  couponCode: z.string().min(1).max(32).optional(),
  clientTotals: z
    .object({
      subtotal: z.number().nonnegative(),
      taxAmount: z.number().nonnegative(),
      shippingAmount: z.number().nonnegative(),
      totalAmount: z.number().nonnegative(),
    })
    .strict()
    .optional(),
}).strict();

export const orderIdParamSchema = z.object({
  orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
}).strict();

export const listMyOrdersQuerySchema = z.object({
  page: positiveIntegerSchema.default(1),
  limit: positiveIntegerSchema.max(100).default(20),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type ListMyOrdersQueryInput = z.infer<typeof listMyOrdersQuerySchema>;
