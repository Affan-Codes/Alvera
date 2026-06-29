import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const createRazorpayOrderSchema = z.object({
  orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
}).strict();

export const verifyPaymentSchema = z.object({
  orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
}).strict();

export type CreateRazorpayOrderInput = z.infer<typeof createRazorpayOrderSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
