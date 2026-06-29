import { z } from 'zod';

export const razorpayWebhookSchema = z.object({
  id: z.string(),
  event: z.string(),
  created_at: z.number().optional(),
  payload: z.record(z.unknown()),
});

export const shiprocketWebhookSchema = z.object({
  event_id: z.string().optional(),
  event_type: z.string().optional(),
  created_at: z.string().optional(),
  payload: z.record(z.unknown()).optional(),
  order_id: z.union([z.string(), z.number()]).optional(),
  shipment_id: z.union([z.string(), z.number()]).optional(),
  status: z.string().optional(),
  current_status: z.string().optional(),
  shipment_status: z.string().optional(),
  sr_order_id: z.union([z.string(), z.number()]).optional(),
  awb_code: z.string().optional(),
  awb: z.string().optional(),
  tracking_url: z.string().optional(),
  track_url: z.string().optional(),
});
