import { Schema, model, Types, type InferSchemaType } from 'mongoose';

function isNonNegativeInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

const couponRedemptionCounterSchema = new Schema(
  {
    couponId: { type: Types.ObjectId, ref: 'Coupon', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    usageCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: (value: number) => isNonNegativeInteger(value),
        message: 'Usage count must be a non-negative integer value',
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

couponRedemptionCounterSchema.index({ couponId: 1, userId: 1 }, { unique: true });

export type CouponRedemptionCounterDocument = InferSchemaType<typeof couponRedemptionCounterSchema>;
export const CouponRedemptionCounterModel = model(
  'CouponRedemptionCounter',
  couponRedemptionCounterSchema
);
