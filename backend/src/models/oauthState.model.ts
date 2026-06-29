import { Schema, model, type InferSchemaType } from 'mongoose';

const oauthStateSchema = new Schema(
  {
    stateHash: { type: String, required: true, unique: true, index: true },
    codeVerifier: { type: String, required: true },
    redirectPath: { type: String, required: false, default: null },
    expiresAt: { type: Date, required: true, index: true },
    usedAt: { type: Date, required: false, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

oauthStateSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
oauthStateSchema.index({ usedAt: 1, expiresAt: 1 });
oauthStateSchema.index({ stateHash: 1, usedAt: 1, expiresAt: 1 });

export type OAuthStateDocument = InferSchemaType<typeof oauthStateSchema>;
export const OAuthStateModel = model('OAuthState', oauthStateSchema);
