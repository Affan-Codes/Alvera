import { Schema, model, type InferSchemaType } from 'mongoose';

const auditEventSchema = new Schema(
  {
    eventType: { type: String, required: true, index: true },
    actorId: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String, required: true, index: true },
    payloadHash: { type: String, required: true },
    metadata: { type: Map, of: Schema.Types.Mixed, required: true },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

auditEventSchema.index({ createdAt: -1 });

export type AuditEventDocument = InferSchemaType<typeof auditEventSchema>;
export const AuditEventModel = model('AuditEvent', auditEventSchema);
