import { Schema, model, Types, type InferSchemaType } from "mongoose";

const refreshTokenSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true, index: true },
    jti: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
    rotatedFromJti: { type: String, required: false, default: null },
    replacedByJti: { type: String, required: false, default: null },
    isRevoked: { type: Boolean, required: true, default: false, index: true },
    revokedAt: { type: Date, required: false, index: true },
    usedAt: { type: Date, required: false, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

refreshTokenSchema.index({ userId: 1, isRevoked: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
refreshTokenSchema.index({ familyId: 1, isRevoked: 1 });
refreshTokenSchema.index(
  { rotatedFromJti: 1 },
  {
    unique: true,
    partialFilterExpression: { rotatedFromJti: { $type: "string" } },
  },
);

export type RefreshTokenDocument = InferSchemaType<typeof refreshTokenSchema>;
export const RefreshTokenModel = model("RefreshToken", refreshTokenSchema);
