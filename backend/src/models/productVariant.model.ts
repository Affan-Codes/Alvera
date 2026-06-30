import { Schema, model, Types, type InferSchemaType } from "mongoose";
import {
  CLOUDINARY_SECURE_HOST,
  VARIANT_MAX_ADDITIONAL_IMAGES,
} from "../constants/product.constants.js";

function isCloudinarySecureUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === CLOUDINARY_SECURE_HOST;
  } catch {
    return false;
  }
}

function isIntegerMoney(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

const variantImageSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isCloudinarySecureUrl(value),
        message: "Image URL must be a secure Cloudinary URL",
      },
    },
    publicId: { type: String, required: true, trim: true },
    alt: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    position: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const productVariantSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: "Product", required: true },
    sku: { type: String, required: true, trim: true },
    size: {
      type: String,
      required: true,
      trim: true,
      set: (value: string) => value.trim().toUpperCase(),
    },
    color: {
      type: String,
      required: true,
      trim: true,
      set: (value: string) => value.trim().toLowerCase(),
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: (value: number) => isIntegerMoney(value),
        message: "Price must be a non-negative integer paise value",
      },
    }, // stored in paise (integer)
    salePrice: {
      type: Number,
      required: false,
      min: 0,
      validate: {
        validator: function (
          this: { price: number },
          value: number | null | undefined,
        ) {
          if (value === null || value === undefined) return true;
          return isIntegerMoney(value) && value < this.price;
        },
        message:
          "Sale price must be a non-negative integer paise value < price",
      },
    }, // stored in paise (integer)
    thumbnailUrl: {
      type: String,
      required: true,
      validate: {
        validator: (value: string) => isCloudinarySecureUrl(value),
        message: "Thumbnail URL must be a secure Cloudinary URL",
      },
    },
    thumbnailPublicId: { type: String, required: true, trim: true },
    images: {
      type: [variantImageSchema],
      required: false,
      default: [],
      validate: [
        {
          validator: (value: unknown[]) =>
            value.length <= VARIANT_MAX_ADDITIONAL_IMAGES,
          message: `Only ${VARIANT_MAX_ADDITIONAL_IMAGES} additional images are allowed`,
        },
        {
          validator: (value: Array<{ position: number }>) => {
            const positions = value.map((item) => item.position);
            return new Set(positions).size === positions.length;
          },
          message: "Image position must be unique per variant",
        },
      ],
    },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

productVariantSchema.index({ productId: 1, isActive: 1, createdAt: 1 });
productVariantSchema.index({ sku: 1 }, { unique: true });
productVariantSchema.index(
  { productId: 1, size: 1, color: 1 },
  { unique: true },
);

export type ProductVariantDocument = InferSchemaType<
  typeof productVariantSchema
>;
export const ProductVariantModel = model(
  "ProductVariant",
  productVariantSchema,
);
