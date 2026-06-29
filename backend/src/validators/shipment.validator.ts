import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const shipmentOrderIdParamSchema = z
  .object({
    orderId: z.string().regex(objectIdRegex, 'Invalid order identifier'),
  })
  .strict();

export type ShipmentOrderIdParamInput = z.infer<typeof shipmentOrderIdParamSchema>;
