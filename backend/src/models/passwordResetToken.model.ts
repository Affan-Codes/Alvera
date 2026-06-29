import { Schema, model, Types, type InferSchemaType } from 'mongoose';

const passwordResetTokenSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    expiresAt: { type: Date, required: true, index: true },
    usedAt: { type: Date, required: false, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetTokenSchema.index({ userId: 1, usedAt: 1, expiresAt: 1 });

export type PasswordResetTokenDocument = InferSchemaType<
  typeof passwordResetTokenSchema
>;
export const PasswordResetTokenModel = model(
  'PasswordResetToken',
  passwordResetTokenSchema
);
