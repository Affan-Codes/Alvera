import { Schema, model, type InferSchemaType } from 'mongoose';

const pendingUploadSchema = new Schema(
  {
    publicId: { type: String, required: true, unique: true },
    cloudName: { type: String, required: true },
    folder: { type: String, required: true },
    productId: { type: Schema.Types.ObjectId, required: true, index: true },
    variantId: { type: String, required: true, index: true },
    uploadedBy: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'COMMITTED', 'ORPHANED'],
      default: 'PENDING',
      index: true,
    },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    versionKey: false,
  }
);

pendingUploadSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type PendingUploadDocument = InferSchemaType<typeof pendingUploadSchema>;
export const PendingUploadModel = model('PendingUpload', pendingUploadSchema);
