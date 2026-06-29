import bcrypt from 'bcryptjs';
import mongoose, { Types } from 'mongoose';
import {
  createAvatarUploadSignature,
  destroyCloudinaryImage,
  getCloudinaryCloudName,
} from '../config/cloudinary.js';
import { EmailVerificationTokenModel } from '../models/emailVerificationToken.model.js';
import { RefreshTokenModel } from '../models/refreshToken.model.js';
import { UserModel } from '../models/user.model.js';
import { hashString, secureRandomHex } from '../utils/crypto.js';
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { sendVerificationEmail } from './email.service.js';
import { writeAuditEvent } from './audit.service.js';
import type {
  ChangePasswordInput,
  UpdateAvatarInput,
  UpdateMeInput,
} from '../validators/user.validator.js';

const PASSWORD_HASH_ROUNDS = 12;

export interface UserSafeProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  avatarUrl: string | null;
  hasPassword: boolean;
  createdAt: Date;
}

export interface AvatarUploadSignatureResult {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  transformation: string;
  signature: string;
  expiresAt: number;
}

interface DuplicateKeyErrorLike {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

function toUserSafeProfile(user: {
  _id: Types.ObjectId;
  fullName: string;
  email: string;
  phone?: string | null;
  role: 'CUSTOMER' | 'ADMIN';
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  avatarUrl?: string | null;
  passwordHash?: string | null;
  createdAt: Date;
}): UserSafeProfile {
  return {
    id: String(user._id),
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    avatarUrl: user.avatarUrl ?? null,
    hasPassword: Boolean(user.passwordHash),
    createdAt: user.createdAt,
  };
}

async function getUserForWrite(userId: string) {
  const user = await UserModel.findById(userId).select(
    '_id email fullName phone role isEmailVerified isPhoneVerified avatarUrl avatarPublicId googleSub +passwordHash createdAt status'
  );
  if (!user || user.status !== 'ACTIVE') {
    throw new NotFoundError('User not found');
  }
  return user;
}

async function assertUniqueEmail(email: string, userId: string): Promise<void> {
  const existing = await UserModel.findOne({
    email,
    _id: { $ne: new Types.ObjectId(userId) },
  })
    .select('_id')
    .lean();

  if (existing) {
    throw new ConflictError('Email already in use');
  }
}

async function assertUniquePhone(phone: string, userId: string): Promise<void> {
  const existing = await UserModel.findOne({
    phone,
    _id: { $ne: new Types.ObjectId(userId) },
  })
    .select('_id')
    .lean();

  if (existing) {
    throw new ConflictError('Phone already in use');
  }
}

function assertAllowedCloudinaryAvatar(avatarUrl: string, avatarPublicId: string): void {
  const cloudName = getCloudinaryCloudName();
  let url: URL;
  try {
    url = new URL(avatarUrl);
  } catch {
    throw new ValidationError('Avatar URL must be a valid URL');
  }
  const expectedPrefix = `/` + cloudName + '/image/upload/';

  if (url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com') {
    throw new ValidationError('Avatar URL must be a secure Cloudinary URL');
  }

  if (!url.pathname.startsWith(expectedPrefix)) {
    throw new ValidationError('Avatar URL does not match Cloudinary account');
  }

  if (!avatarPublicId.startsWith('users/avatars/')) {
    throw new ValidationError('Avatar public ID must be under users/avatars');
  }

  if (!url.pathname.includes('/users/avatars/')) {
    throw new ValidationError('Avatar URL must point to users/avatars folder');
  }

  if (!url.pathname.includes(`/${avatarPublicId}`)) {
    throw new ValidationError('Avatar URL and public ID do not match');
  }
}

function isDuplicateKeyError(error: unknown): error is DuplicateKeyErrorLike {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeError = error as DuplicateKeyErrorLike;
  return maybeError.code === 11000;
}

function mapDuplicateKeyConflict(error: unknown): never {
  if (!isDuplicateKeyError(error)) {
    throw error;
  }

  const keyPattern = error.keyPattern ?? {};
  if ('email' in keyPattern) {
    throw new ConflictError('Email already in use');
  }

  if ('phone' in keyPattern) {
    throw new ConflictError('Phone already in use');
  }

  throw new ConflictError('Profile value already in use');
}

export async function getMe(userId: string): Promise<UserSafeProfile> {
  const user = await UserModel.findById(userId)
    .select(
      '_id fullName email phone role isEmailVerified isPhoneVerified avatarUrl +passwordHash createdAt status'
    )
    .lean();

  if (!user || user.status !== 'ACTIVE') {
    throw new NotFoundError('User not found');
  }

  return toUserSafeProfile({
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    avatarUrl: user.avatarUrl ?? null,
    passwordHash: user.passwordHash ?? null,
    createdAt: user.createdAt,
  });
}

export async function updateMe(
  userId: string,
  input: UpdateMeInput
): Promise<UserSafeProfile> {
  const user = await getUserForWrite(userId);
  let nameChanged = false;
  let emailChanged = false;
  let phoneChanged = false;

  if (input.name !== undefined) {
    const normalizedName = input.name.trim();
    if (normalizedName !== user.fullName) {
      user.fullName = normalizedName;
      nameChanged = true;
    }
  }

  if (input.email !== undefined) {
    // Block email changes for Google OAuth accounts.
    // Their identity is bound to their Google email via googleSub.
    // Allowing changes creates mismatches, breaks recovery, and is a
    // potential account takeover vector.
    if (user.googleSub) {
      throw new ValidationError(
        'Email cannot be changed for accounts signed in with Google.'
      );
    }
    const normalizedEmail = input.email.toLowerCase().trim();
    if (normalizedEmail !== user.email) {
      await assertUniqueEmail(normalizedEmail, userId);
      user.email = normalizedEmail;
      user.isEmailVerified = false;
      emailChanged = true;
    }
  }

  if (input.phone !== undefined) {
    const normalizedPhone = input.phone.trim();
    const currentPhone = user.phone ?? null;
    if (normalizedPhone !== currentPhone) {
      await assertUniquePhone(normalizedPhone, userId);
      user.phone = normalizedPhone;
      user.isPhoneVerified = false;
      phoneChanged = true;
    }
  }

  const requiresSessionReset = emailChanged || phoneChanged;
  const verificationRawToken = emailChanged ? secureRandomHex(32) : null;

  if (requiresSessionReset) {
    const now = new Date();
    const txSession = await mongoose.startSession();
    try {
      await txSession.withTransaction(async () => {
        try {
          await user.save({ session: txSession });
        } catch (error) {
          mapDuplicateKeyConflict(error);
        }

        if (emailChanged && verificationRawToken) {
          await EmailVerificationTokenModel.updateMany(
            { userId: user._id, usedAt: null },
            { $set: { usedAt: now } },
            { session: txSession }
          );
          await EmailVerificationTokenModel.create(
            [
              {
                userId: user._id,
                tokenHash: hashString(verificationRawToken),
                expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
              },
            ],
            { session: txSession }
          );
        }

        await UserModel.updateOne(
          { _id: user._id },
          { $inc: { sessionVersion: 1 } },
          { session: txSession }
        );
        await RefreshTokenModel.updateMany(
          { userId: user._id, isRevoked: false },
          { $set: { isRevoked: true, revokedAt: now } },
          { session: txSession }
        );
      });
    } finally {
      await txSession.endSession();
    }

    if (emailChanged && verificationRawToken) {
      await sendVerificationEmail(user.email, verificationRawToken, user.fullName);
    }
  } else if (nameChanged) {
    try {
      await user.save();
    } catch (error) {
      mapDuplicateKeyConflict(error);
    }
  }

  await writeAuditEvent({
    eventType: 'USER_PROFILE_UPDATED',
    actorId: userId,
    entityType: 'AUTH',
    entityId: userId,
    payloadHash: hashString(
      JSON.stringify({
        nameChanged,
        emailChanged,
        phoneChanged,
      })
    ),
    metadata: {
      emailChanged,
      phoneChanged,
      nameChanged,
    },
  });

  return toUserSafeProfile({
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    avatarUrl: user.avatarUrl ?? null,
    passwordHash: user.passwordHash ?? null,
    createdAt: user.createdAt,
  });
}

export async function changePassword(
  userId: string,
  input: ChangePasswordInput
): Promise<void> {
  const user = await UserModel.findById(userId).select('_id +passwordHash status');
  if (!user || user.status !== 'ACTIVE' || !user.passwordHash) {
    throw new UnauthorizedError('Invalid credentials');
  }

  const isValidCurrentPassword = await bcrypt.compare(
    input.currentPassword,
    user.passwordHash
  );
  if (!isValidCurrentPassword) {
    throw new UnauthorizedError('Invalid credentials');
  }

  const nextPasswordHash = await bcrypt.hash(input.newPassword, PASSWORD_HASH_ROUNDS);
  const now = new Date();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      await UserModel.updateOne(
        { _id: user._id },
        {
          $set: { passwordHash: nextPasswordHash },
          $inc: { sessionVersion: 1 },
        },
        { session }
      );

      await RefreshTokenModel.updateMany(
        { userId: user._id, isRevoked: false },
        { $set: { isRevoked: true, revokedAt: now } },
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  await writeAuditEvent({
    eventType: 'USER_PASSWORD_CHANGED',
    actorId: userId,
    entityType: 'AUTH',
    entityId: userId,
    payloadHash: hashString(`${userId}:${now.toISOString()}`),
    metadata: {},
  });
}

export async function createMyAvatarUploadSignature(
  userId: string
): Promise<AvatarUploadSignatureResult> {
  const user = await UserModel.findById(userId).select('_id status').lean();
  if (!user || user.status !== 'ACTIVE') {
    throw new NotFoundError('User not found');
  }

  return createAvatarUploadSignature();
}

export async function updateMyAvatar(
  userId: string,
  input: UpdateAvatarInput
): Promise<UserSafeProfile> {
  assertAllowedCloudinaryAvatar(input.avatarUrl, input.avatarPublicId);
  const user = await getUserForWrite(userId);

  const previousPublicId = user.avatarPublicId ?? null;
  user.avatarUrl = input.avatarUrl;
  user.avatarPublicId = input.avatarPublicId;
  try {
    await user.save();
  } catch (saveError) {
    try {
      await destroyCloudinaryImage(input.avatarPublicId);
    } catch (cleanupError) {
      logger.error('Failed to rollback Cloudinary avatar after DB save failure', {
        avatarPublicId: input.avatarPublicId,
        cleanupError,
      });
    }
    throw saveError;
  }

  if (previousPublicId && previousPublicId !== input.avatarPublicId) {
    try {
      await destroyCloudinaryImage(previousPublicId);
    } catch (err) {
      logger.error('Failed to destroy old avatar', { previousPublicId, err });
    }
  }

  await writeAuditEvent({
    eventType: 'USER_AVATAR_UPDATED',
    actorId: userId,
    entityType: 'AUTH',
    entityId: userId,
    payloadHash: hashString(JSON.stringify({ avatarPublicId: input.avatarPublicId })),
    metadata: {
      avatarUpdated: true,
    },
  });

  return toUserSafeProfile({
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    avatarUrl: user.avatarUrl ?? null,
    passwordHash: user.passwordHash ?? null,
    createdAt: user.createdAt,
  });
}

export async function deleteMyAvatar(userId: string): Promise<UserSafeProfile> {
  const user = await getUserForWrite(userId);

  const publicIdToDelete = user.avatarPublicId ?? null;
  user.avatarUrl = null;
  user.avatarPublicId = null;
  await user.save();

  if (publicIdToDelete) {
    try {
      await destroyCloudinaryImage(publicIdToDelete);
    } catch (err) {
      logger.error('Failed to destroy avatar CDN asset after DB delete', {
        publicIdToDelete,
        err,
      });
    }
  }

  await writeAuditEvent({
    eventType: 'USER_AVATAR_REMOVED',
    actorId: userId,
    entityType: 'AUTH',
    entityId: userId,
    payloadHash: hashString(`${userId}:avatar-removed`),
    metadata: {},
  });

  return toUserSafeProfile({
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone ?? null,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    avatarUrl: user.avatarUrl ?? null,
    passwordHash: user.passwordHash ?? null,
    createdAt: user.createdAt,
  });
}
