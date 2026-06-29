import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;

export const validateCartSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
            quantity: z.number().int().positive().max(20),
          })
          .strict()
      )
      .min(1),
  })
  .strict();

export type ValidateCartInput = z.infer<typeof validateCartSchema>;
