import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { REFUND_STATUS } from '../constants/refund.constants.js';

const refundSchema = new Schema(
  {
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, index: true },
    paymentId: { type: Types.ObjectId, ref: 'Payment', required: true, index: true },
    providerRefundId: { type: String, required: false, sparse: true, unique: true },
    status: {
      type: String,
      enum: Object.values(REFUND_STATUS),
      required: true,
      default: REFUND_STATUS.INITIATED,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    initiatedBy: { type: Types.ObjectId, ref: 'User', required: true },
    processedAt: { type: Date, required: false },
    restocked: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

refundSchema.index({ orderId: 1, paymentId: 1 }, { unique: true });

export type RefundDocument = InferSchemaType<typeof refundSchema>;
export const RefundModel = model('Refund', refundSchema);
