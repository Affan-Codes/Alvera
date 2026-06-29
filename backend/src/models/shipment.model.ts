import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { SHIPMENT_STATUS } from '../constants/shipment.constants.js';

const shipmentSchema = new Schema(
  {
    orderId: { type: Types.ObjectId, ref: 'Order', required: true, unique: true, index: true },
    provider: { type: String, required: true, default: 'SHIPROCKET' },
    providerShipmentId: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      index: true,
    },
    providerOrderId: {
      type: String,
      required: false,
    },
    awbCode: { type: String, required: false },
    trackingUrl: { type: String, required: false },
    status: {
      type: String,
      enum: Object.values(SHIPMENT_STATUS),
      required: true,
      default: SHIPMENT_STATUS.PENDING,
      index: true,
    },
    lastProviderPayloadHash: { type: String, required: false },
    lastSyncedAt: { type: Date, required: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

shipmentSchema.index(
  { providerOrderId: 1 },
  {
    sparse: true,
  }
);

export type ShipmentDocument = InferSchemaType<typeof shipmentSchema>;
export const ShipmentModel = model('Shipment', shipmentSchema);
