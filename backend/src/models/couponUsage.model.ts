import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const couponUsageSchema = new Schema(
  {
    couponId: { type: Types.ObjectId, ref: 'Coupon', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

couponUsageSchema.index({ couponId: 1, userId: 1, orderId: 1 }, { unique: true });
// Supports per-user usage counting within transactions for limit enforcement.
couponUsageSchema.index({ couponId: 1, userId: 1 });

export type CouponUsageDocument = InferSchemaType<typeof couponUsageSchema>;
export const CouponUsageModel = model('CouponUsage', couponUsageSchema);
