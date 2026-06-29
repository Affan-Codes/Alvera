import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const emailVerificationTokenSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, required: false, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

emailVerificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
emailVerificationTokenSchema.index({ userId: 1, usedAt: 1, expiresAt: 1 });

export type EmailVerificationTokenDocument = InferSchemaType<
  typeof emailVerificationTokenSchema
>;
export const EmailVerificationTokenModel = model(
  'EmailVerificationToken',
  emailVerificationTokenSchema
);
