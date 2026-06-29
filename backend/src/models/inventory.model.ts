import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const inventorySchema = new Schema(
  {
    variantId: {
      type: Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      unique: true,
      index: true,
    },
    stock: { type: Number, required: true, min: 0, default: 0, index: true },
    lowStockThreshold: { type: Number, required: true, default: 5, min: 0 },
    version: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export type InventoryDocument = InferSchemaType<typeof inventorySchema>;
export const InventoryModel = model('Inventory', inventorySchema);
