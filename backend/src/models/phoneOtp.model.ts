import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { OTP_PURPOSE } from '../constants/auth.constants.js';

const phoneOtpSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    phone: { type: String, required: true, index: true },
    purpose: {
      type: String,
      enum: Object.values(OTP_PURPOSE),
      required: true,
    },
    otpHash: { type: String, required: true },
    attempts: { type: Number, default: 0, required: true },
    maxAttempts: { type: Number, default: 5, required: true },
    isUsed: { type: Boolean, default: false, required: true, index: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, required: false },
    loginTokenHash: { type: String, required: false, sparse: true, unique: true },
    loginTokenExpiresAt: { type: Date, required: false },
    loginTokenUsedAt: { type: Date, required: false },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

phoneOtpSchema.index({ userId: 1, purpose: 1 });
phoneOtpSchema.index({ phone: 1, purpose: 1, isUsed: 1 });
phoneOtpSchema.index(
  { userId: 1, purpose: 1, isUsed: 1 },
  {
    unique: true,
    partialFilterExpression: { isUsed: false },
  }
);
phoneOtpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type PhoneOtpDocument = InferSchemaType<typeof phoneOtpSchema>;
export const PhoneOtpModel = model('PhoneOtp', phoneOtpSchema);
