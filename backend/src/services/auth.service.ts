import bcrypt from "bcryptjs";
import { createHash } from "crypto";
import { OAuth2Client } from "google-auth-library";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../config/env.js";
import { OTP_PURPOSE, USER_ROLES } from "../constants/auth.constants.js";
import type { AdminSubRole } from "../constants/rbac.constants.js";
import { EmailVerificationTokenModel } from "../models/emailVerificationToken.model.js";
import { OAuthStateModel } from "../models/oauthState.model.js";
import { PasswordResetTokenModel } from "../models/passwordResetToken.model.js";
import { PhoneOtpModel } from "../models/phoneOtp.model.js";
import { RefreshTokenModel } from "../models/refreshToken.model.js";
import { UserModel } from "../models/user.model.js";
import { AdminProfileModel } from "../models/adminProfile.model.js";
import { twilioClient } from "../providers/twilio.provider.js";
import { hashString, safeEqual, secureRandomHex } from "../utils/crypto.js";
import {
  AppError,
  ConflictError,
  ExternalServiceError,
  UnauthorizedError,
} from "../utils/errors.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  generateOtp,
  isMongoDuplicateKeyError,
  isWithinWindow,
} from "../utils/otp.js";
import {
  issueTokenPair,
  type TokenPair,
  verifyRefreshToken,
} from "../utils/jwt.js";
import {
  sanitizeInternalRedirectPath,
} from "../utils/frontendUrls.js";
import { writeAuditEvent } from "./audit.service.js";
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "./email.service.js";

const PASSWORD_HASH_ROUNDS = 12;
const EMAIL_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TOKEN_TTL_MS = 30 * 60 * 1000;
const LOGIN_OTP_TTL_MS = 10 * 60 * 1000;
const LOGIN_OTP_TICKET_TTL_MS = 5 * 60 * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const REFRESH_REUSE_GRACE_MS = 10 * 1000;

const REGISTER_RESPONSE_MESSAGE =
  "If registration is possible, verification instructions will be sent";
const RESEND_VERIFICATION_RESPONSE_MESSAGE =
  "If the account exists, verification instructions have been sent";

const googleOAuthClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export interface AuthResult {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: "CUSTOMER" | "ADMIN";
    isEmailVerified: boolean;
    isPhoneVerified: boolean;
  };
  tokens: TokenPair;
}

export interface RegisterResult {
  message: string;
}

export interface VerifiedLoginOtpResult {
  loginToken: string;
  expiresInSeconds: number;
}

interface ConsumedOAuthStateResult {
  codeVerifier: string;
  redirectPath: string | null;
}

interface GoogleTokenResponse {
  id_token: string;
}

interface GoogleUserProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name: string;
}

function toBase64UrlSha256(value: string): string {
  return createHash("sha256")
    .update(value)
    .digest("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function buildUserPayload(user: {
  _id: Types.ObjectId;
  email: string;
  fullName: string;
  role: "CUSTOMER" | "ADMIN";
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
}): AuthResult["user"] {
  return {
    id: String(user._id),
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
  };
}

async function persistRefreshToken(
  userId: string,
  tokenPair: TokenPair,
  options?: {
    rotatedFromJti?: string;
    familyId?: string;
  },
): Promise<void> {
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_IN_SECONDS * 1000,
  );
  const familyId = options?.familyId ?? tokenPair.refreshJti;

  await RefreshTokenModel.create({
    userId,
    jti: tokenPair.refreshJti,
    familyId,
    tokenHash: hashString(tokenPair.refreshToken),
    expiresAt,
    rotatedFromJti: options?.rotatedFromJti ?? null,
    // NOTE: null is intentional for new sessions (not rotations).
    // The DB index uses partialFilterExpression: { rotatedFromJti: { $type: 'string' } }
    // so null values are NOT indexed. Do NOT change the index to sparse:true —
    // sparse indexes DO index explicit null values, which breaks multi-session creation.
    replacedByJti: null,
    isRevoked: false,
    revokedAt: null,
    usedAt: null,
  });
}

async function revokeRefreshFamily(
  familyId: string,
  now = new Date(),
): Promise<void> {
  await RefreshTokenModel.updateMany(
    { familyId, isRevoked: false },
    { $set: { isRevoked: true, revokedAt: now } },
  );
}

async function revokeAllRefreshTokensForUser(
  userId: string | Types.ObjectId,
  now = new Date(),
): Promise<void> {
  await RefreshTokenModel.updateMany(
    { userId, isRevoked: false },
    { $set: { isRevoked: true, revokedAt: now } },
  );
}

async function issueSessionForUser(user: {
  _id: Types.ObjectId;
  email: string;
  fullName: string;
  role: "CUSTOMER" | "ADMIN";
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  sessionVersion: number;
}): Promise<AuthResult> {
  const adminSubRole =
    user.role === USER_ROLES.ADMIN
      ? ((await AdminProfileModel.findOne({ userId: user._id })
          .select("subRole")
          .lean())?.subRole as AdminSubRole | undefined)
      : undefined;

  const accessOverrides = adminSubRole ? { adminSubRole } : undefined;
  const tokens = issueTokenPair(
    {
      userId: String(user._id),
      email: user.email,
      role: user.role,
      isPhoneVerified: user.isPhoneVerified,
      sessionVersion: user.sessionVersion,
    },
    accessOverrides ? { accessOverrides } : undefined
  );
  await persistRefreshToken(String(user._id), tokens);

  return {
    user: buildUserPayload(user),
    tokens,
  };
}

export async function register(
  fullName: string,
  email: string,
  password: string,
): Promise<RegisterResult> {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await UserModel.findOne({ email: normalizedEmail })
    .select("_id")
    .lean();

  if (existing) {
    return { message: REGISTER_RESPONSE_MESSAGE };
  }

  try {
    const passwordHash = await bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
    const user = await UserModel.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash,
      role: USER_ROLES.CUSTOMER,
      isEmailVerified: false,
      isPhoneVerified: false,
    });

    const verificationRawToken = secureRandomHex(32);
    await EmailVerificationTokenModel.create({
      userId: user._id,
      tokenHash: hashString(verificationRawToken),
      expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
    });

    await sendVerificationEmail(
      user.email,
      verificationRawToken,
      user.fullName,
    );
  } catch (error) {
    if (!isMongoDuplicateKeyError(error)) {
      throw error;
    }
  }

  return { message: REGISTER_RESPONSE_MESSAGE };
}

export async function login(
  email: string,
  password: string,
): Promise<AuthResult> {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await UserModel.findOne({ email: normalizedEmail }).select(
    "_id email fullName role isEmailVerified isPhoneVerified passwordHash status sessionVersion",
  );

  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (user.status !== "ACTIVE") {
    throw new UnauthorizedError("Invalid email or password");
  }

  // Intentionally block password logins for unverified emails to enforce
  // account proof-of-ownership before any authenticated session is issued.
  if (!user.isEmailVerified) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const passwordOk = await bcrypt.compare(password, user.passwordHash);
  if (!passwordOk) {
    throw new UnauthorizedError("Invalid email or password");
  }

  return issueSessionForUser({
    _id: user._id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    sessionVersion: user.sessionVersion,
  });
}

export async function refresh(refreshToken: string): Promise<TokenPair> {
  let payload: ReturnType<typeof verifyRefreshToken>;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(401, "REFRESH_TOKEN_INVALID", "Invalid refresh token");
  }

  if (!Types.ObjectId.isValid(payload.userId)) {
    throw new AppError(401, "REFRESH_TOKEN_INVALID", "Invalid refresh token");
  }

  const now = new Date();
  const refreshHash = hashString(refreshToken);
  const nextRefreshJti = secureRandomHex(16);

  const consumedTokenRow = await RefreshTokenModel.findOneAndUpdate(
    {
      jti: payload.jti,
      tokenHash: refreshHash,
      isRevoked: false,
      revokedAt: null,
      expiresAt: { $gt: now },
    },
    {
      $set: {
        isRevoked: true,
        revokedAt: now,
        usedAt: now,
        replacedByJti: nextRefreshJti,
      },
    },
    { new: true },
  );

  if (!consumedTokenRow) {
    const existingTokenRow = await RefreshTokenModel.findOne({
      jti: payload.jti,
    }).lean();
    if (!existingTokenRow) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Invalid refresh token");
    }

    if (!safeEqual(existingTokenRow.tokenHash, refreshHash)) {
      throw new AppError(401, "REFRESH_TOKEN_INVALID", "Invalid refresh token");
    }

    if (existingTokenRow.expiresAt <= now) {
      throw new AppError(401, "REFRESH_TOKEN_EXPIRED", "Refresh token expired");
    }

    // NOTE: If usedAt is null, the token was revoked by logoutAll or an admin action —
    // not by a normal rotation. isWithinWindow(null, ...) returns false by design,
    // which correctly bypasses the grace-window path and falls through to full family
    // revocation. Do NOT add a null-guard here — that would break the security invariant.
    const recentlyRotated =
      existingTokenRow.isRevoked &&
      Boolean(existingTokenRow.replacedByJti) &&
      isWithinWindow(existingTokenRow.usedAt, now, REFRESH_REUSE_GRACE_MS);

    if (recentlyRotated) {
      throw new AppError(
        409,
        "REFRESH_TOKEN_ALREADY_ROTATED",
        "Refresh token was already rotated",
      );
    }

    await revokeRefreshFamily(existingTokenRow.familyId, now);
    await writeAuditEvent({
      eventType: "AUTH_REFRESH_TOKEN_REUSE_DETECTED",
      actorId: String(existingTokenRow.userId),
      entityType: "AUTH",
      entityId: existingTokenRow.jti,
      payloadHash: hashString(
        `${existingTokenRow.familyId}:${existingTokenRow.jti}:${now.toISOString()}`,
      ),
      metadata: {
        familyId: existingTokenRow.familyId,
        jti: existingTokenRow.jti,
      },
    });
    throw new AppError(
      401,
      "REFRESH_TOKEN_REUSE_DETECTED",
      "Refresh token reuse detected",
    );
  }

  const user = await UserModel.findById(payload.userId)
    .select("_id email role isPhoneVerified status sessionVersion")
    .lean();

  if (
    !user ||
    user.status !== "ACTIVE" ||
    payload.sessionVersion !== user.sessionVersion
  ) {
    throw new AppError(401, "SESSION_REVOKED", "Session has been revoked");
  }

  const adminSubRole =
    user.role === USER_ROLES.ADMIN
      ? ((await AdminProfileModel.findOne({ userId: user._id })
          .select("subRole")
          .lean())?.subRole as AdminSubRole | undefined)
      : undefined;

  const nextTokenOptions: Parameters<typeof issueTokenPair>[1] = {
    overrideRefreshJti: nextRefreshJti,
  };
  if (adminSubRole) {
    nextTokenOptions.accessOverrides = { adminSubRole };
  }

  const nextTokens = issueTokenPair(
    {
      userId: String(user._id),
      email: user.email,
      role: user.role,
      isPhoneVerified: user.isPhoneVerified,
      sessionVersion: user.sessionVersion,
    },
    nextTokenOptions,
  );

  await persistRefreshToken(String(user._id), nextTokens, {
    rotatedFromJti: payload.jti,
    familyId: consumedTokenRow.familyId,
  });

  return nextTokens;
}

export async function logout(refreshToken: string): Promise<void> {
  try {
    const payload = verifyRefreshToken(refreshToken);
    const refreshHash = hashString(refreshToken);
    const tokenRow = await RefreshTokenModel.findOne({
      jti: payload.jti,
      tokenHash: refreshHash,
    }).lean();
    if (!tokenRow) return;
    await revokeRefreshFamily(tokenRow.familyId);
  } catch (error) {
    if (error instanceof AppError || error instanceof jwt.JsonWebTokenError)
      return;
    throw error;
  }
}

export async function logoutBySessionJti(
  userId: string,
  sessionJti: string,
): Promise<void> {
  const tokenRow = await RefreshTokenModel.findOne({
    userId,
    jti: sessionJti,
  })
    .select("familyId")
    .lean();

  // sessionJti is the root refresh jti for the session family.
  // If the exact token row is gone after rotations, the root jti itself is the familyId.
  const familyId = tokenRow?.familyId ?? sessionJti;
  await revokeRefreshFamily(familyId);
}

export async function logoutAll(userId: string): Promise<void> {
  await revokeAllRefreshTokensForUser(userId);
  await UserModel.updateOne({ _id: userId }, { $inc: { sessionVersion: 1 } });
}

export async function verifyEmail(rawToken: string): Promise<void> {
  const now = new Date();
  const tokenHash = hashString(rawToken);
  const tokenRow = await EmailVerificationTokenModel.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true },
  );

  if (!tokenRow) {
    const existingTokenRow = await EmailVerificationTokenModel.findOne({
      tokenHash,
    })
      .select("expiresAt usedAt userId")
      .lean();

    if (!existingTokenRow) {
      throw new AppError(
        400,
        "EMAIL_TOKEN_INVALID",
        "Email verification token is invalid",
      );
    }

    if (existingTokenRow.expiresAt <= now) {
      throw new AppError(
        400,
        "EMAIL_TOKEN_EXPIRED",
        "Email verification token has expired",
      );
    }

    if (existingTokenRow.usedAt) {
      const user = await UserModel.findById(existingTokenRow.userId)
        .select("isEmailVerified")
        .lean();
      if (user?.isEmailVerified) {
        return;
      }
    }

    throw new AppError(
      400,
      "EMAIL_TOKEN_INVALID",
      "Email verification token is invalid",
    );
  }

  const updatedUser = await UserModel.findOneAndUpdate(
    { _id: tokenRow.userId, isEmailVerified: false },
    { $set: { isEmailVerified: true } },
    { new: true },
  )
    .select("_id")
    .lean();

  if (!updatedUser) {
    const user = await UserModel.findById(tokenRow.userId)
      .select("isEmailVerified")
      .lean();
    if (!user?.isEmailVerified) {
      throw new AppError(
        400,
        "EMAIL_TOKEN_INVALID",
        "Email verification token is invalid",
      );
    }
  }

  await EmailVerificationTokenModel.updateMany(
    {
      userId: tokenRow.userId,
      _id: { $ne: tokenRow._id },
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
  );
}

export async function resendVerification(
  email: string,
): Promise<{ message: string }> {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await UserModel.findOne({
    email: normalizedEmail,
    status: "ACTIVE",
  })
    .select("_id email fullName isEmailVerified")
    .lean();

  if (!user || user.isEmailVerified) {
    return { message: RESEND_VERIFICATION_RESPONSE_MESSAGE };
  }

  const now = new Date();
  await EmailVerificationTokenModel.updateMany(
    {
      userId: user._id,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
  );

  const verificationRawToken = secureRandomHex(32);
  const created = await EmailVerificationTokenModel.create({
    userId: user._id,
    tokenHash: hashString(verificationRawToken),
    expiresAt: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
  });

  try {
    await sendVerificationEmail(
      user.email,
      verificationRawToken,
      user.fullName,
    );
  } catch {
    await EmailVerificationTokenModel.updateOne(
      { _id: created._id },
      { $set: { usedAt: new Date() } },
    );
    throw new ExternalServiceError("SMTP", "Failed to send verification email");
  }

  return { message: RESEND_VERIFICATION_RESPONSE_MESSAGE };
}

export async function requestPasswordReset(email: string): Promise<void> {
  const normalizedEmail = email.toLowerCase().trim();
  const user = await UserModel.findOne({
    email: normalizedEmail,
    status: "ACTIVE",
  })
    .select("_id email")
    .lean();

  if (!user) return;

  const now = new Date();
  await PasswordResetTokenModel.updateMany(
    { userId: user._id, usedAt: null },
    { $set: { usedAt: now } },
  );

  const rawToken = secureRandomHex(32);
  const created = await PasswordResetTokenModel.create({
    userId: user._id,
    tokenHash: hashString(rawToken),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MS),
  });

  try {
    await sendPasswordResetEmail(user.email, rawToken);
  } catch {
    await PasswordResetTokenModel.updateOne(
      { _id: created._id },
      { $set: { usedAt: new Date() } },
    );
    throw new ExternalServiceError(
      "SMTP",
      "Failed to send password reset email",
    );
  }
}

export async function resetPassword(
  rawToken: string,
  newPassword: string,
): Promise<void> {
  const now = new Date();
  const tokenHash = hashString(rawToken);
  const tokenRow = await PasswordResetTokenModel.findOneAndUpdate(
    {
      tokenHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true },
  );

  if (!tokenRow) {
    const existingTokenRow = await PasswordResetTokenModel.findOne({
      tokenHash,
    })
      .select("expiresAt usedAt")
      .lean();

    if (!existingTokenRow || existingTokenRow.usedAt) {
      throw new AppError(
        400,
        "PASSWORD_RESET_TOKEN_INVALID",
        "Password reset token is invalid",
      );
    }

    if (existingTokenRow.expiresAt <= now) {
      throw new AppError(
        400,
        "PASSWORD_RESET_TOKEN_EXPIRED",
        "Password reset token has expired",
      );
    }

    throw new AppError(
      400,
      "PASSWORD_RESET_TOKEN_INVALID",
      "Password reset token is invalid",
    );
  }

  const user = await UserModel.findById(tokenRow.userId).select("_id status");
  if (!user || user.status !== "ACTIVE") {
    throw new UnauthorizedError("User is not active");
  }

  const passwordHash = await bcrypt.hash(newPassword, PASSWORD_HASH_ROUNDS);
  await UserModel.updateOne(
    { _id: user._id },
    { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
  );

  await PasswordResetTokenModel.updateMany(
    { userId: tokenRow.userId, usedAt: null },
    { $set: { usedAt: now } },
  );

  const userId = String(tokenRow.userId);
  await revokeAllRefreshTokensForUser(userId, now);
}

export async function setPassword(
  userId: string,
  newPassword: string,
): Promise<void> {
  const now = new Date();
  const user = await UserModel.findById(userId)
    .select("_id +passwordHash status")
    .lean();
  if (!user || user.status !== "ACTIVE") {
    throw new UnauthorizedError("User not found");
  }

  if (user.passwordHash) {
    throw new AppError(
      409,
      "PASSWORD_ALREADY_SET",
      "Use change-password to update your existing password",
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, PASSWORD_HASH_ROUNDS);
  await UserModel.updateOne(
    { _id: userId },
    { $set: { passwordHash }, $inc: { sessionVersion: 1 } },
  );
  await revokeAllRefreshTokensForUser(userId, now);
}

export async function requestLoginOtp(phone: string): Promise<void> {
  const normalizedPhone = phone.trim();
  const user = await UserModel.findOne({
    phone: normalizedPhone,
    isPhoneVerified: true,
    status: "ACTIVE",
  })
    .select("_id")
    .lean();

  if (!user) return;

  const now = new Date();
  const existing = await PhoneOtpModel.findOne({
    userId: user._id,
    phone: normalizedPhone,
    purpose: OTP_PURPOSE.LOGIN,
    isUsed: false,
    expiresAt: { $gt: now },
  })
    .select("_id createdAt")
    .lean();

  if (existing) {
    const createdAt =
      existing.createdAt instanceof Date ? existing.createdAt : null;
    if (isWithinWindow(createdAt, now, OTP_RESEND_COOLDOWN_MS)) {
      return;
    }

    await PhoneOtpModel.updateOne(
      { _id: existing._id, isUsed: false },
      { $set: { isUsed: true, usedAt: now } },
    );
  }

  const otp = generateOtp();
  const otpHash = hashString(otp);
  let createdOtpId: Types.ObjectId | null = null;

  try {
    const createdOtp = await PhoneOtpModel.create({
      userId: user._id,
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.LOGIN,
      otpHash,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      isUsed: false,
      expiresAt: new Date(Date.now() + LOGIN_OTP_TTL_MS),
      usedAt: null,
      loginTokenHash: null,
      loginTokenExpiresAt: null,
      loginTokenUsedAt: null,
    });
    createdOtpId = createdOtp._id;
  } catch (error) {
    if (isMongoDuplicateKeyError(error)) {
      return;
    }
    throw error;
  }

  try {
    await twilioClient.messages.create({
      to: normalizedPhone,
      from: env.TWILIO_PHONE_NUMBER,
      body: `Your Aaysha Collections sign-in code is ${otp}`,
    });
  } catch {
    if (createdOtpId) {
      const deleted = await PhoneOtpModel.deleteOne({ _id: createdOtpId });
      if (deleted.deletedCount === 0) {
        await PhoneOtpModel.updateOne(
          { _id: createdOtpId, isUsed: false },
          { $set: { isUsed: true, usedAt: now } },
        );
      }
    }
    throw new ExternalServiceError("Twilio", "SMS delivery failed");
  }
}

export async function verifyLoginOtp(
  phone: string,
  otp: string,
): Promise<VerifiedLoginOtpResult> {
  const normalizedPhone = phone.trim();
  const now = new Date();
  const loginToken = secureRandomHex(32);

  const consumedRecord = await PhoneOtpModel.findOneAndUpdate(
    {
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.LOGIN,
      otpHash: hashString(otp),
      isUsed: false,
      expiresAt: { $gt: now },
      attempts: { $lt: OTP_MAX_ATTEMPTS },
    },
    {
      $set: {
        isUsed: true,
        usedAt: now,
        loginTokenHash: hashString(loginToken),
        loginTokenExpiresAt: new Date(Date.now() + LOGIN_OTP_TICKET_TTL_MS),
        loginTokenUsedAt: null,
      },
    },
    {
      new: true,
      sort: { createdAt: -1 },
    },
  );

  if (consumedRecord) {
    return {
      loginToken,
      expiresInSeconds: LOGIN_OTP_TICKET_TTL_MS / 1000,
    };
  }

  const incrementedRecord = await PhoneOtpModel.findOneAndUpdate(
    {
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.LOGIN,
      isUsed: false,
      expiresAt: { $gt: now },
      attempts: { $lt: OTP_MAX_ATTEMPTS },
    },
    { $inc: { attempts: 1 } },
    {
      new: true,
      sort: { createdAt: -1 },
    },
  );

  if (!incrementedRecord) {
    const exceededRecord = await PhoneOtpModel.findOne({
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.LOGIN,
      isUsed: false,
      expiresAt: { $gt: now },
      attempts: { $gte: OTP_MAX_ATTEMPTS },
    })
      .select("_id")
      .sort({ createdAt: -1 })
      .lean();

    if (exceededRecord) {
      await PhoneOtpModel.updateOne(
        { _id: exceededRecord._id, isUsed: false },
        { $set: { isUsed: true, usedAt: now } },
      );
      throw new AppError(401, "OTP_ATTEMPTS_EXCEEDED", "OTP attempts exceeded");
    }

    throw new AppError(400, "OTP_INVALID_OR_EXPIRED", "Invalid or expired OTP");
  }

  if (incrementedRecord.attempts >= incrementedRecord.maxAttempts) {
    await PhoneOtpModel.updateOne(
      { _id: incrementedRecord._id, isUsed: false },
      { $set: { isUsed: true, usedAt: now } },
    );
    throw new AppError(401, "OTP_ATTEMPTS_EXCEEDED", "OTP attempts exceeded");
  }

  throw new AppError(400, "OTP_INVALID", "Invalid OTP");
}

export async function loginWithOtp(
  phone: string,
  loginToken: string,
): Promise<AuthResult> {
  const normalizedPhone = phone.trim();
  const tokenHash = hashString(loginToken);
  const now = new Date();

  const record = await PhoneOtpModel.findOneAndUpdate(
    {
      phone: normalizedPhone,
      purpose: OTP_PURPOSE.LOGIN,
      isUsed: true,
      loginTokenHash: tokenHash,
      loginTokenUsedAt: null,
      loginTokenExpiresAt: { $gt: now },
    },
    { $set: { loginTokenUsedAt: now } },
    { new: true },
  );

  if (!record) throw new UnauthorizedError("Invalid OTP login token");

  const user = await UserModel.findById(record.userId).select(
    "_id email fullName role isEmailVerified isPhoneVerified phone status sessionVersion",
  );

  if (
    !user ||
    user.status !== "ACTIVE" ||
    !user.isPhoneVerified ||
    user.phone !== normalizedPhone
  ) {
    throw new UnauthorizedError("Invalid OTP login token");
  }

  return issueSessionForUser({
    _id: user._id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    sessionVersion: user.sessionVersion,
  });
}

export async function createOAuthState(
  redirectPath?: string | null
): Promise<string> {
  const state = secureRandomHex(32);
  const codeVerifier = secureRandomHex(48);
  const codeChallenge = toBase64UrlSha256(codeVerifier);

  await OAuthStateModel.create({
    stateHash: hashString(state),
    codeVerifier,
    redirectPath: sanitizeInternalRedirectPath(redirectPath),
    expiresAt: new Date(Date.now() + OAUTH_STATE_TTL_MS),
    usedAt: null,
  });

  return buildGoogleOAuthUrl(state, codeChallenge);
}

export async function consumeOAuthState(
  state: string
): Promise<ConsumedOAuthStateResult> {
  const now = new Date();
  const stateHash = hashString(state);
  const consumedState = await OAuthStateModel.findOneAndUpdate(
    {
      stateHash,
      usedAt: null,
      expiresAt: { $gt: now },
    },
    { $set: { usedAt: now } },
    { new: true },
  )
    .select("codeVerifier redirectPath")
    .lean();

  if (consumedState) {
    if (!consumedState.codeVerifier) {
      throw new AppError(401, "OAUTH_STATE_INVALID", "OAuth state is invalid");
    }
    return {
      codeVerifier: consumedState.codeVerifier,
      redirectPath: sanitizeInternalRedirectPath(consumedState.redirectPath),
    };
  }

  const existingState = await OAuthStateModel.findOne({ stateHash })
    .select("usedAt expiresAt")
    .lean();

  if (!existingState) {
    throw new AppError(401, "OAUTH_STATE_INVALID", "OAuth state is invalid");
  }

  if (existingState.usedAt) {
    throw new AppError(
      401,
      "OAUTH_STATE_ALREADY_USED",
      "OAuth state has already been used",
    );
  }

  if (existingState.expiresAt <= now) {
    throw new AppError(401, "OAUTH_STATE_EXPIRED", "OAuth state has expired");
  }

  throw new AppError(401, "OAUTH_STATE_INVALID", "OAuth state is invalid");
}

export function buildGoogleOAuthUrl(
  state: string,
  codeChallenge: string,
): string {
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: env.GOOGLE_CALLBACK_URL,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    include_granted_scopes: "true",
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function exchangeGoogleCode(
  code: string,
  codeVerifier: string,
): Promise<GoogleTokenResponse> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: env.GOOGLE_CALLBACK_URL,
      grant_type: "authorization_code",
      code_verifier: codeVerifier,
    }),
  });

  if (!response.ok) {
    throw new UnauthorizedError("Google token exchange failed");
  }

  const tokenResponse = (await response.json()) as Partial<GoogleTokenResponse>;
  if (
    typeof tokenResponse.id_token !== "string" ||
    tokenResponse.id_token.length === 0
  ) {
    throw new UnauthorizedError("Google token exchange failed");
  }

  return { id_token: tokenResponse.id_token };
}

async function verifyGoogleIdToken(
  idToken: string,
): Promise<GoogleUserProfile> {
  try {
    const ticket = await googleOAuthClient.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload) {
      throw new UnauthorizedError("Google ID token payload is invalid");
    }

    if (payload.email_verified !== true) {
      throw new UnauthorizedError("Google account email is not verified");
    }

    if (
      payload.iss !== "accounts.google.com" &&
      payload.iss !== "https://accounts.google.com"
    ) {
      throw new UnauthorizedError("Google ID token issuer is invalid");
    }

    if (!payload.sub || !payload.email) {
      throw new UnauthorizedError("Google ID token payload is invalid");
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email,
      email_verified: payload.email_verified,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError("Google ID token verification failed");
  }
}

export async function loginWithGoogleCode(
  code: string,
  codeVerifier: string,
): Promise<AuthResult> {
  const tokenResponse = await exchangeGoogleCode(code, codeVerifier);
  const profile = await verifyGoogleIdToken(tokenResponse.id_token);

  const normalizedEmail = profile.email.toLowerCase();
  let user = await UserModel.findOne({ googleSub: profile.sub }).select(
    "_id email fullName role isEmailVerified isPhoneVerified status sessionVersion",
  );

  if (user) {
    if (user.email.toLowerCase() !== normalizedEmail) {
      throw new ConflictError("Google account/email mismatch");
    }
  } else {
    const userByEmail = await UserModel.findOne({ email: normalizedEmail });
    if (!userByEmail) {
      try {
        user = await UserModel.create({
          email: normalizedEmail,
          fullName: profile.name,
          googleSub: profile.sub,
          role: USER_ROLES.CUSTOMER,
          isEmailVerified: true,
          isPhoneVerified: false,
        });
      } catch (createError) {
        if (!isMongoDuplicateKeyError(createError)) {
          throw createError;
        }
        // Concurrent creation: re-fetch the user that won the race
        const createdByRace = await UserModel.findOne({
          $or: [{ googleSub: profile.sub }, { email: normalizedEmail }],
        }).select(
          "_id email fullName role isEmailVerified isPhoneVerified status sessionVersion",
        );
        if (!createdByRace) {
          throw new AppError(
            500,
            "INTERNAL_ERROR",
            "Unexpected user creation conflict",
          );
        }
        user = createdByRace;
      }
    } else {
      if (!userByEmail.isEmailVerified) {
        throw new ConflictError(
          "Existing account email must be verified before Google linking",
        );
      }
      if (userByEmail.googleSub && userByEmail.googleSub !== profile.sub) {
        throw new ConflictError("Google account is linked to another profile");
      }
      const updatedUser = await UserModel.findOneAndUpdate(
        {
          _id: userByEmail._id,
          status: "ACTIVE",
        },
        {
          $set: {
            googleSub: profile.sub,
            isEmailVerified: true,
          },
        },
        { new: true },
      ).select(
        "_id email fullName role isEmailVerified isPhoneVerified status sessionVersion",
      );

      if (!updatedUser) {
        throw new UnauthorizedError("User is not active");
      }

      user = updatedUser;
    }
  }

  if (!user || user.status !== "ACTIVE") {
    throw new UnauthorizedError("User is not active");
  }

  return issueSessionForUser({
    _id: user._id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isPhoneVerified: user.isPhoneVerified,
    sessionVersion: user.sessionVersion,
  });
}
