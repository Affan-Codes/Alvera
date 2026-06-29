import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const orderItemSchema = new Schema(
  {
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, index: true },
    productId: { type: Types.ObjectId, ref: 'Product', required: true },
    variantId: { type: Types.ObjectId, ref: 'ProductVariant', required: true },
    sku: { type: String, required: true },
    productName: { type: String, required: true },
    size: { type: String, required: true },
    color: { type: String, required: true },
    thumbnailUrl: { type: String, required: false, default: null },
    originalPrice: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    unitPrice: { type: Number, required: true, min: 0 }, // stored in paise (integer)
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 }, // stored in paise (integer)
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

orderItemSchema.index({ orderId: 1, variantId: 1 });

export type OrderItemDocument = InferSchemaType<typeof orderItemSchema>;
export const OrderItemModel = model('OrderItem', orderItemSchema);
