import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { PAYMENT_PROVIDER, PAYMENT_STATUS } from '../constants/payment.constants.js';

const paymentSchema = new Schema(
  {
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, index: true },
    provider: {
      type: String,
      enum: Object.values(PAYMENT_PROVIDER),
      required: true,
      default: PAYMENT_PROVIDER.RAZORPAY,
    },
    providerOrderId: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      index: true,
    },
    providerPaymentId: { type: String, required: false, unique: true, sparse: true },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      required: true,
      default: PAYMENT_STATUS.CREATED,
      index: true,
    },
    amount: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    refundedAmount: { type: Number, required: true, min: 0, default: 0 }, // stored in paise (integer)
    currency: { type: String, required: true, default: 'INR' },
    signatureVerified: { type: Boolean, required: true, default: false },
    capturedAt: { type: Date, required: false },
    failedAt: { type: Date, required: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

paymentSchema.index({ orderId: 1, status: 1 });
paymentSchema.index({ orderId: 1, provider: 1 }, { unique: true });

export type PaymentDocument = InferSchemaType<typeof paymentSchema>;
export const PaymentModel = model('Payment', paymentSchema);
