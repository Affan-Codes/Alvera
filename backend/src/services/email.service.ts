import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ExternalServiceError } from '../utils/errors.js';
import { buildFrontendUrl } from '../utils/frontendUrls.js';
import { logger } from '../utils/logger.js';
import { generateVerifyEmailTemplate } from '../emails/templates/verifyEmail.js';

export async function sendVerificationEmail(
  email: string,
  token: string,
  userName = 'there'
): Promise<void> {
  const verificationUrl = buildVerificationUrl(token, email);
  const html = generateVerifyEmailTemplate({
    userName,
    verificationUrl,
  });

  try {
    await smtpTransporter.sendMail({
      from: env.SMTP_FROM,
      to: email,
      subject: 'Verify your email',
      html,
    });
  } catch (error) {
    logger.error('Failed to send verification email', {
      email,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw new ExternalServiceError('SMTP', 'Failed to send verification email');
  }
}

export async function sendPasswordResetEmail(
  email: string,
  token: string
): Promise<void> {
  const resetUrl = buildPasswordResetUrl(token);
  const html = `
    <div style="font-family: 'Manrope', Arial, sans-serif; color: #2a2726; line-height: 1.6;">
      <h2 style="margin: 0 0 12px;">Reset your password</h2>
      <p style="margin: 0 0 12px;">
        We received a request to reset your AayeshaCollections account password.
      </p>
      <p style="margin: 0 0 20px;">
        This link is valid for 30 minutes. If you did not request this, you can ignore this email.
      </p>
      <a
        href="${resetUrl}"
        style="
          display: inline-block;
          padding: 10px 18px;
          border-radius: 10px;
          text-decoration: none;
          background: #8f4f5f;
          color: #ffffff;
          font-weight: 600;
        "
      >
        Reset Password
      </a>
      <p style="margin: 20px 0 0; color: #5f5a58; font-size: 13px;">
        If the button does not work, copy and paste this link into your browser:
      </p>
      <p style="word-break: break-all; margin: 6px 0 0; color: #5f5a58; font-size: 13px;">
        ${resetUrl}
      </p>
    </div>
  `;

  try {
    await smtpTransporter.sendMail({
      from: env.SMTP_FROM,
      to: email,
      subject: 'Reset your password',
      html,
    });
  } catch (error) {
    logger.error('Failed to send password reset email', {
      email,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw new ExternalServiceError('SMTP', 'Failed to send password reset email');
  }
}

const smtpTransporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465 ? true : env.SMTP_SECURE,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
  connectionTimeout: 10_000,
  socketTimeout: 10_000,
});

function buildVerificationUrl(token: string, email: string): string {
  return buildFrontendUrl('/verify-email', { token, email });
}

function buildPasswordResetUrl(token: string): string {
  return buildFrontendUrl('/reset-password', { token });
}
