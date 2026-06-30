import { Schema, model, type InferSchemaType } from "mongoose";
import { COUPON_TYPE } from "../constants/coupon.constants.js";

function isNonNegativeInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

const couponSchema = new Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: Object.values(COUPON_TYPE),
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: function (
          this: { type: (typeof COUPON_TYPE)[keyof typeof COUPON_TYPE] },
          value: number,
        ) {
          if (!isNonNegativeInteger(value)) {
            return false;
          }

          if (this.type === COUPON_TYPE.PERCENTAGE) {
            return value <= 10000;
          }

          return true;
        },
        message:
          "Coupon value must be a non-negative integer. FLAT values are stored in paise and PERCENTAGE values are stored in basis points (100 = 1%, 10000 = 100%)",
      },
    },
    minOrderValue: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => isNonNegativeInteger(value),
        message:
          "Minimum order value must be a non-negative integer paise value",
      },
    }, // stored in paise (integer)
    maxDiscountCap: {
      type: Number,
      default: null,
      min: 0,
      validate: {
        validator: (value: number | null | undefined) =>
          value === null || value === undefined || isNonNegativeInteger(value),
        message:
          "Maximum discount cap must be a non-negative integer paise value",
      },
    }, // stored in paise (integer)
    globalUsageLimit: {
      type: Number,
      default: null,
      min: 0,
      validate: {
        validator: (value: number | null | undefined) =>
          value === null || value === undefined || isNonNegativeInteger(value),
        message: "Global usage limit must be a non-negative integer value",
      },
    },
    perUserLimit: {
      type: Number,
      default: 1,
      min: 0,
      validate: {
        validator: (value: number) => isNonNegativeInteger(value),
        message: "Per-user limit must be a non-negative integer value",
      },
    },
    usageCount: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => isNonNegativeInteger(value),
        message: "Usage count must be a non-negative integer value",
      },
    },
    expiresAt: { type: Date, required: false },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ isActive: 1, expiresAt: 1 });

export type CouponDocument = InferSchemaType<typeof couponSchema>;
export const CouponModel = model("Coupon", couponSchema);
