import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const productReviewSchema = new Schema(
  {
    productId: { type: Types.ObjectId, ref: 'Product', required: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    comment: { type: String, required: true, trim: true, maxlength: 1000 },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      required: true,
      default: 'PENDING',
      index: true,
    },
    moderationNote: { type: String, required: false, trim: true, maxlength: 500 },
    approvedAt: { type: Date, required: false },
    rejectedAt: { type: Date, required: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

productReviewSchema.index({ productId: 1, userId: 1 }, { unique: true });
productReviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

export type ProductReviewDocument = InferSchemaType<typeof productReviewSchema>;
export const ProductReviewModel = model('ProductReview', productReviewSchema);
