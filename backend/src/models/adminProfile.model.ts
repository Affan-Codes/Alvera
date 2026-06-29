import { Schema, model, Types, type InferSchemaType } from 'mongoose';
import { ADMIN_SUB_ROLES } from '../constants/rbac.constants.js';

const adminProfileSchema = new Schema(
  {
    userId: {
      type: Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    subRole: {
      type: String,
      enum: Object.values(ADMIN_SUB_ROLES),
      required: true,
      default: ADMIN_SUB_ROLES.OPERATIONS_ADMIN,
    },
    grantedBy: { type: Types.ObjectId, ref: 'User', required: true },
    grantedAt: { type: Date, required: true, default: Date.now },
    notes: { type: String, required: false, maxlength: 500 },
  },
  { timestamps: true, versionKey: false }
);

export type AdminProfileDocument = InferSchemaType<typeof adminProfileSchema>;
export const AdminProfileModel = model('AdminProfile', adminProfileSchema);
