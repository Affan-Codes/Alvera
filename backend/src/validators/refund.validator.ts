import { z } from 'zod';
const objectIdRegex = /^[a-f\d]{24}$/i;

export const refundOrderParamSchema = z.object({
  orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
}).strict();

export const createRefundSchema = z.object({
  reason: z.string().min(3).max(200),
});

export type CreateRefundInput = z.infer<typeof createRefundSchema>;
