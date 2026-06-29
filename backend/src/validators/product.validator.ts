import { z } from 'zod';
import {
  PRODUCT_LIMIT_MAX,
  VARIANT_MAX_ADDITIONAL_IMAGES,
} from '../constants/product.constants.js';

const objectIdRegex = /^[a-f\d]{24}$/i;
const slugRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const variantImageSchema = z
  .object({
    url: z
      .string()
      .url()
      .startsWith('https://res.cloudinary.com/', 'Image URL must be Cloudinary secure URL'),
    publicId: z.string().min(3),
    alt: z.string().min(2).max(160),
    position: z.number().int().min(1),
  })
  .strict();

function hasUniquePositions(images: Array<{ position: number }>): boolean {
  const positions = images.map((image) => image.position);
  return new Set(positions).size === positions.length;
}

const strictMoney = z.number().int().nonnegative();
const adminReasonSchema = z.string().trim().min(10).max(500);

export const listProductsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(PRODUCT_LIMIT_MAX).default(20),
    category: z.string().min(2).max(80).optional(),
    q: z.string().trim().min(1).max(120).optional(),
    minPrice: z.coerce.number().int().nonnegative().optional(),
    maxPrice: z.coerce.number().int().nonnegative().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (
      value.minPrice !== undefined &&
      value.maxPrice !== undefined &&
      value.minPrice > value.maxPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['minPrice'],
        message: 'minPrice cannot be greater than maxPrice',
      });
    }
  });

export const productSlugParamSchema = z
  .object({
    slug: z.string().regex(slugRegex, 'Invalid product slug'),
  })
  .strict();

export const productIdParamSchema = z
  .object({
    productId: z.string().regex(objectIdRegex, 'Invalid product identifier'),
  })
  .strict();

export const variantIdParamSchema = z
  .object({
    productId: z.string().regex(objectIdRegex, 'Invalid product identifier'),
    variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
  })
  .strict();

export const createProductSchema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2).max(120),
  description: z.string().min(5).max(4000).optional(),
  category: z.string().min(2),
  reason: adminReasonSchema,
}).strict();

export const createVariantSchema = z.object({
  variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
  sku: z.string().min(2),
  size: z.string().min(1),
  color: z.string().min(1),
  price: strictMoney,
  salePrice: strictMoney.optional(),
  thumbnailUrl: z
    .string()
    .url()
    .startsWith('https://res.cloudinary.com/', 'Thumbnail URL must be Cloudinary secure URL'),
  thumbnailPublicId: z.string().min(3),
  images: z.array(variantImageSchema).max(VARIANT_MAX_ADDITIONAL_IMAGES).default([]),
  reason: adminReasonSchema,
}).strict().superRefine((value, ctx) => {
  if (value.salePrice !== undefined && value.salePrice >= value.price) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['salePrice'],
      message: 'salePrice must be < price',
    });
  }

  if (!hasUniquePositions(value.images)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['images'],
      message: 'Image positions must be unique',
    });
  }
});

export const updateVariantSchema = z
  .object({
    size: z.string().min(1).optional(),
    color: z.string().min(1).optional(),
    price: strictMoney.optional(),
    salePrice: strictMoney.nullable().optional(),
    thumbnailUrl: z
      .string()
      .url()
      .startsWith('https://res.cloudinary.com/', 'Thumbnail URL must be Cloudinary secure URL')
      .optional(),
    thumbnailPublicId: z.string().min(3).optional(),
    images: z.array(variantImageSchema).max(VARIANT_MAX_ADDITIONAL_IMAGES).optional(),
    isActive: z.boolean().optional(),
    reason: adminReasonSchema,
  })
  .strict()
  .refine(
    (value) =>
      value.size !== undefined ||
      value.color !== undefined ||
      value.price !== undefined ||
      value.salePrice !== undefined ||
      value.thumbnailUrl !== undefined ||
      value.thumbnailPublicId !== undefined ||
      value.images !== undefined ||
      value.isActive !== undefined,
    { message: 'At least one field must be provided' }
  )
  .superRefine((value, ctx) => {
    const nextPrice = value.price;
    const nextSalePrice = value.salePrice;
    if (
      nextPrice !== undefined &&
      nextSalePrice !== undefined &&
      nextSalePrice !== null &&
      nextSalePrice >= nextPrice
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['salePrice'],
        message: 'salePrice must be < price',
      });
    }

    if (value.images !== undefined && !hasUniquePositions(value.images)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['images'],
        message: 'Image positions must be unique',
      });
    }
  });

export const createVariantUploadSignatureSchema = z
  .object({
    productId: z.string().regex(objectIdRegex, 'Invalid product identifier'),
    variantId: z.string().regex(objectIdRegex, 'Invalid variant identifier'),
  })
  .strict();

export const deleteVariantSchema = z
  .object({
    reason: adminReasonSchema,
  })
  .strict();

export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type CreateVariantInput = z.infer<typeof createVariantSchema>;
export type UpdateVariantInput = z.infer<typeof updateVariantSchema>;
export type CreateVariantUploadSignatureInput = z.infer<
  typeof createVariantUploadSignatureSchema
>;
export type DeleteVariantInput = z.infer<typeof deleteVariantSchema>;
