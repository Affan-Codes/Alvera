import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;
const couponCodeSchema = z.string().min(1).max(32).transform((value) => value.trim().toUpperCase());
const couponItemSchema = z
  .object({
    variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
    quantity: z.number().int().positive().max(20),
  })
  .strict();

export const applyCouponSchema = z
  .object({
    orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
    couponCode: couponCodeSchema,
  })
  .strict();

export const validateCouponSchema = z
  .object({
    couponCode: couponCodeSchema,
    items: z.array(couponItemSchema).min(1),
  })
  .strict();

export type ApplyCouponInput = z.infer<typeof applyCouponSchema>;
export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
