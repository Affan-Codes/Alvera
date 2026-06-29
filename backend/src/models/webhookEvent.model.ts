import { Schema, model, type InferSchemaType } from 'mongoose';

const webhookEventSchema = new Schema(
  {
    provider: { type: String, required: true },
    eventId: { type: String, required: true },
    eventType: { type: String, required: true },
    payloadHash: { type: String, required: true },
    rawBody: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    signatureVerified: { type: Boolean, required: true },
    status: {
      type: String,
      enum: ['PROCESSING', 'PROCESSED', 'FAILED', 'DEAD_LETTER'],
      default: 'PROCESSING',
      required: true,
      index: true,
    },
    retryCount: { type: Number, required: true, default: 0 },
    nextRetryAt: { type: Date, required: false },
    processedAt: { type: Date, required: false },
    error: { type: String, required: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

webhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export type WebhookEventDocument = InferSchemaType<typeof webhookEventSchema>;
export const WebhookEventModel = model('WebhookEvent', webhookEventSchema);
