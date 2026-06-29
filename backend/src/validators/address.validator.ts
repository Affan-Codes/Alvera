import { z } from 'zod';

const objectIdRegex = /^[a-f\d]{24}$/i;
const phoneRegex = /^\+?[1-9]\d{7,14}$/;
const indiaPincodeRegex = /^\d{6}$/;

function requiresIndianPincode(country: string): boolean {
  return country.trim().toUpperCase() === 'IN';
}

const addressBaseSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(phoneRegex, 'Phone must be a valid international format'),
  line1: z.string().min(3).max(200),
  line2: z.string().max(200).optional(),
  landmark: z.string().max(200).optional(),
  district: z
    .string()
    .max(120)
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  city: z.string().min(2).max(120),
  state: z.string().min(2).max(120),
  pincode: z.string().min(3).max(12),
  country: z.string().min(2).max(3).default('IN'),
});

export const createAddressSchema = addressBaseSchema
  .extend({
    isDefault: z.boolean().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (requiresIndianPincode(value.country) && !indiaPincodeRegex.test(value.pincode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pincode'],
        message: 'Pincode must be a 6-digit number for country IN',
      });
    }
  });

export const updateAddressSchema = z
  .object({
    fullName: z.string().min(2).max(120).optional(),
    phone: z
      .string()
      .trim()
      .regex(phoneRegex, 'Phone must be a valid international format')
      .optional(),
    line1: z.string().min(3).max(200).optional(),
    line2: z.string().max(200).nullable().optional(),
    landmark: z.string().max(200).nullable().optional(),
    district: z.string().max(120).nullable().optional(),
    city: z.string().min(2).max(120).optional(),
    state: z.string().min(2).max(120).optional(),
    pincode: z.string().min(3).max(12).optional(),
    country: z.string().min(2).max(3).optional(),
    isDefault: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.fullName !== undefined ||
      value.phone !== undefined ||
      value.line1 !== undefined ||
      value.line2 !== undefined ||
      value.landmark !== undefined ||
      value.district !== undefined ||
      value.city !== undefined ||
      value.state !== undefined ||
      value.pincode !== undefined ||
      value.country !== undefined ||
      value.isDefault !== undefined,
    { message: 'At least one field must be provided' }
  )
  .superRefine((value, ctx) => {
    const nextCountry = value.country;
    const nextPincode = value.pincode;
    if (
      nextCountry !== undefined &&
      requiresIndianPincode(nextCountry) &&
      nextPincode !== undefined &&
      !indiaPincodeRegex.test(nextPincode)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['pincode'],
        message: 'Pincode must be a 6-digit number for country IN',
      });
    }
  });

export const addressIdParamSchema = z
  .object({
    id: z.string().regex(objectIdRegex, 'Invalid address identifier'),
  })
  .strict();

export type CreateAddressInput = z.infer<typeof createAddressSchema>;
export type UpdateAddressInput = z.infer<typeof updateAddressSchema>;
