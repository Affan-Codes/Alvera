import { Schema, model, type InferSchemaType } from 'mongoose';

const idempotencyRecordSchema = new Schema(
  {
    key: { type: String, required: true },
    route: { type: String, required: true },
    userId: { type: String, required: true },
    requestHash: { type: String, required: true },
    nonce: { type: String, required: false },
    responseSnapshot: { type: Schema.Types.Mixed, required: false },
    responseStatusCode: { type: Number, required: false },
    status: {
      type: String,
      enum: ['PROCESSING', 'COMPLETED', 'FAILED'],
      required: true,
      default: 'PROCESSING',
      index: true,
    },
    expiresAt: { type: Date, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

idempotencyRecordSchema.index({ key: 1, route: 1, userId: 1 }, { unique: true });
idempotencyRecordSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type IdempotencyRecordDocument = InferSchemaType<
  typeof idempotencyRecordSchema
>;
export const IdempotencyRecordModel = model(
  'IdempotencyRecord',
  idempotencyRecordSchema
);
