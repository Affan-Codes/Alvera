import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const addressSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    line2: { type: String, required: false, default: null, trim: true },
    landmark: { type: String, required: false, default: null, trim: true },
    district: {
      type: String,
      required: false,
      trim: true,
      default: undefined,
    },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    country: { type: String, required: true, default: 'IN', trim: true },
    isDefault: { type: Boolean, required: true, default: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

addressSchema.index({ userId: 1 });
addressSchema.index(
  { userId: 1, isDefault: 1 },
  {
    unique: true,
    partialFilterExpression: { isDefault: true },
    name: 'user_default_address_unique',
  }
);

export type AddressDocument = InferSchemaType<typeof addressSchema>;
export const AddressModel = model('Address', addressSchema);
