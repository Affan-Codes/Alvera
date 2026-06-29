import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { OTP_PURPOSE } from '../constants/auth.constants.js';
import { PhoneOtpModel } from '../models/phoneOtp.model.js';
import { UserModel } from '../models/user.model.js';
import { twilioClient } from '../providers/twilio.provider.js';
import { hashString } from '../utils/crypto.js';
import { writeAuditEvent } from './audit.service.js';
import {
  AppError,
  ExternalServiceError,
  NotFoundError,
} from '../utils/errors.js';
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  generateOtp,
  isMongoDuplicateKeyError,
  isWithinWindow,
} from '../utils/otp.js';

export async function sendPhoneVerificationOtp(
  userId: string,
  phone: string
): Promise<void> {
  const normalizedPhone = phone.trim();
  const now = new Date();
  const user = await UserModel.findById(userId).select('_id').lean();
  if (!user) throw new NotFoundError('User not found');

  const phoneOwnedByAnotherUser = await UserModel.findOne({
    phone: normalizedPhone,
    _id: { $ne: user._id },
    isPhoneVerified: true,
  })
    .select('_id')
    .lean();

  if (phoneOwnedByAnotherUser) {
    throw new AppError(
      409,
      'PHONE_ALREADY_IN_USE',
      'Phone number is already linked to another account'
    );
  }

  const existing = await PhoneOtpModel.findOne({
    userId,
    purpose: OTP_PURPOSE.PHONE_VERIFY,
    isUsed: false,
    expiresAt: { $gt: now },
  })
    .select('_id createdAt')
    .lean();

  if (existing) {
    const createdAt = existing.createdAt instanceof Date ? existing.createdAt : null;
    if (isWithinWindow(createdAt, now, OTP_RESEND_COOLDOWN_MS)) {
      throw new AppError(
        429,
        'OTP_RESEND_COOLDOWN',
        'OTP already sent, please wait before retrying'
      );
    }

    await PhoneOtpModel.updateOne(
      { _id: existing._id, isUsed: false },
      { $set: { isUsed: true, usedAt: now } }
    );
  }

  const otp = generateOtp();
  const otpHash = hashString(otp);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  let createdOtpId: string | null = null;
  try {
    const createdOtp = await PhoneOtpModel.create({
      userId,
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.PHONE_VERIFY,
      otpHash,
      expiresAt,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      isUsed: false,
    });
    createdOtpId = String(createdOtp._id);
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      throw new AppError(
        429,
        'OTP_RESEND_COOLDOWN',
        'OTP already sent, please wait before retrying'
      );
    }
    throw error;
  }

  try {
    await twilioClient.messages.create({
      to: normalizedPhone,
      from: env.TWILIO_PHONE_NUMBER,
      body: `Your Aaysha Collections verification code is ${otp}`,
    });
  } catch {
    if (createdOtpId) {
      const deleted = await PhoneOtpModel.deleteOne({ _id: createdOtpId });
      if (deleted.deletedCount === 0) {
        await PhoneOtpModel.updateOne(
          { _id: createdOtpId, isUsed: false },
          { $set: { isUsed: true, usedAt: now } }
        );
      }
    }
    throw new ExternalServiceError('Twilio', 'SMS delivery failed');
  }
}

export async function verifyPhoneOtp(
  userId: string,
  phone: string,
  otp: string
): Promise<void> {
  const normalizedPhone = phone.trim();
  const now = new Date();

  const mongoSession = await mongoose.startSession();
  let consumedRecord: { id: string } | null = null;

  try {
    await mongoSession.withTransaction(async () => {
      const matchedOtpRecord = await PhoneOtpModel.findOneAndUpdate(
        {
          userId,
          phone: normalizedPhone,
          purpose: OTP_PURPOSE.PHONE_VERIFY,
          otpHash: hashString(otp),
          isUsed: false,
          expiresAt: { $gt: now },
          attempts: { $lt: OTP_MAX_ATTEMPTS },
        },
        {
          $set: {
            isUsed: true,
            usedAt: now,
          },
        },
        {
          new: true,
          sort: { createdAt: -1 },
          session: mongoSession,
        }
      ).lean();

      if (!matchedOtpRecord) {
        throw new AppError(400, 'OTP_INVALID_OR_EXPIRED', 'Invalid or expired OTP');
      }

      await UserModel.findByIdAndUpdate(
        userId,
        {
          $set: {
            phone: normalizedPhone,
            isPhoneVerified: true,
          },
        },
        { session: mongoSession }
      );

      consumedRecord = { id: String(matchedOtpRecord._id) };
    });
  } catch (error) {
    if (error instanceof AppError) {
      if (error.code === 'OTP_INVALID_OR_EXPIRED') {
        consumedRecord = null;
      } else {
        throw error;
      }
    } else if (isMongoDuplicateKeyError(error)) {
      throw new AppError(
        409,
        'PHONE_ALREADY_IN_USE',
        'Phone number is already linked to another account'
      );
    } else {
      throw error;
    }
  } finally {
    await mongoSession.endSession();
  }

  if (consumedRecord) {
    await writeAuditEvent({
      eventType: 'AUTH_PHONE_VERIFIED',
      actorId: userId,
      entityType: 'AUTH',
      entityId: userId,
      payloadHash: hashString(`${userId}:${normalizedPhone}:${now.toISOString()}`),
      metadata: {
        phoneLast4: normalizedPhone.slice(-4),
      },
    });
    return;
  }

  const incrementedRecord = await PhoneOtpModel.findOneAndUpdate(
    {
      userId,
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.PHONE_VERIFY,
      isUsed: false,
      expiresAt: { $gt: now },
      attempts: { $lt: OTP_MAX_ATTEMPTS },
    },
    { $inc: { attempts: 1 } },
    {
      new: true,
      sort: { createdAt: -1 },
    }
  );

  if (!incrementedRecord) {
    const exceededRecord = await PhoneOtpModel.findOne({
      userId,
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.PHONE_VERIFY,
      isUsed: false,
      expiresAt: { $gt: now },
      attempts: { $gte: OTP_MAX_ATTEMPTS },
    })
      .select('_id')
      .sort({ createdAt: -1 })
      .lean();

    if (exceededRecord) {
      await PhoneOtpModel.updateOne(
        { _id: exceededRecord._id, isUsed: false },
        { $set: { isUsed: true, usedAt: now } }
      );
      throw new AppError(401, 'OTP_ATTEMPTS_EXCEEDED', 'OTP attempts exceeded');
    }

    throw new AppError(400, 'OTP_INVALID_OR_EXPIRED', 'Invalid or expired OTP');
  }

  if (incrementedRecord.attempts >= incrementedRecord.maxAttempts) {
    await PhoneOtpModel.updateOne(
      { _id: incrementedRecord._id, isUsed: false },
      { $set: { isUsed: true, usedAt: now } }
    );
    throw new AppError(401, 'OTP_ATTEMPTS_EXCEEDED', 'OTP attempts exceeded');
  }

  throw new AppError(400, 'OTP_INVALID', 'Invalid OTP');
}
