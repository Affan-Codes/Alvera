import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const orderStatusHistorySchema = new Schema(
  {
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, index: true },
    fromStatus: { type: String, required: true },
    toStatus: { type: String, required: true },
    triggeredBy: { type: String, required: true },
    trigger: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed, required: false },
  },
  { timestamps: true, versionKey: false }
);

orderStatusHistorySchema.index({ orderId: 1, createdAt: -1 });
orderStatusHistorySchema.index({ toStatus: 1, createdAt: -1 });
orderStatusHistorySchema.index({ trigger: 1, createdAt: -1 });

export type OrderStatusHistoryDocument = InferSchemaType<typeof orderStatusHistorySchema>;
export const OrderStatusHistoryModel = model('OrderStatusHistory', orderStatusHistorySchema);
