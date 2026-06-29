import { Schema, model, type InferSchemaType } from 'mongoose';
import { USER_ROLES } from '../constants/auth.constants.js';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: false, select: false },
    fullName: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.CUSTOMER,
      required: true,
    },
    googleSub: { type: String, unique: true, sparse: true },
    phone: { type: String, unique: true, sparse: true, trim: true },
    avatarUrl: { type: String, required: false, default: null },
    avatarPublicId: { type: String, required: false, default: null },
    isEmailVerified: { type: Boolean, default: false, required: true },
    isPhoneVerified: { type: Boolean, default: false, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'SUSPENDED'],
      default: 'ACTIVE',
      required: true,
    },
    sessionVersion: { type: Number, required: true, default: 0 },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.index({ role: 1 });
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleSub: 1 }, { unique: true, sparse: true });
userSchema.index({ phone: 1 }, { unique: true, sparse: true });

userSchema.set('toJSON', {
  transform: (_doc, ret: Record<string, unknown>) => {
    delete ret.passwordHash;
    delete ret.googleSub;
    delete ret.status;
    delete ret.avatarPublicId;
    delete ret.sessionVersion;
    return ret;
  },
});

export type UserDocument = InferSchemaType<typeof userSchema> & { _id: string };
export const UserModel = model('User', userSchema);
