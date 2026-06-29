import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { ORDER_STATUS } from '../constants/order.constants.js';

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUS),
      required: true,
      default: ORDER_STATUS.PENDING_PAYMENT,
      index: true,
    },
    currency: { type: String, required: true, default: 'INR' },
    subtotal: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    taxAmount: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    shippingAmount: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    totalAmount: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    couponCode: { type: String, default: null },
    couponDiscountAmount: { type: Number, default: 0 }, // stored in paise (integer)
    couponSnapshot: { type: Schema.Types.Mixed, default: null },
    addressId: { type: Types.ObjectId, ref: 'Address', required: false, index: true },
    shippingFullName: { type: String, required: true },
    shippingPhone: { type: String, required: true },
    shippingLine1: { type: String, required: true },
    shippingLine2: { type: String, required: false, default: null },
    shippingCity: { type: String, required: true },
    shippingState: { type: String, required: true },
    shippingPincode: { type: String, required: true },
    shippingCountry: { type: String, required: true, default: 'IN' },
    phoneVerifiedAt: { type: Date, required: false },
    paidAt: { type: Date, required: false },
    placedAt: { type: Date, required: true, default: Date.now },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderSchema.index({ userId: 1, createdAt: -1 });
orderSchema.index({ addressId: 1, status: 1 });

export type OrderDocument = InferSchemaType<typeof orderSchema>;
export const OrderModel = model('Order', orderSchema);
