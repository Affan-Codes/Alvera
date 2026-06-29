import { randomInt } from 'crypto';

export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 45_000;

export function generateOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function isMongoDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: number }).code === 11000
  );
}

export function isWithinWindow(
  value: Date | null | undefined,
  now: Date,
  windowMs: number
): boolean {
  if (!value) return false;
  return now.getTime() - value.getTime() <= windowMs;
}
