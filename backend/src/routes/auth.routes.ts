import { Router } from 'express';
import {
  googleCallbackGetController,
  googleInitController,
  loginController,
  loginOtpController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
  requestLoginOtpController,
  requestPasswordResetController,
  resendVerificationController,
  resetPasswordController,
  setPasswordController,
  sendPhoneOtpController,
  verifyEmailController,
  verifyLoginOtpController,
  verifyPhoneOtpController,
} from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import {
  authLimiter,
  loginLimiter,
  logoutLimiter,
  oauthCallbackLimiter,
  otpLimiter,
  otpLoginLimiter,
  otpRequestLimiter,
  otpVerifyLimiter,
  refreshLimiter,
  resetLimiter,
} from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody } from '../middlewares/validate.js';
import {
  loginSchema,
  loginOtpSchema,
  registerSchema,
  requestLoginOtpSchema,
  requestPasswordResetSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  setPasswordSchema,
  sendOtpSchema,
  verifyEmailSchema,
  verifyLoginOtpSchema,
  verifyOtpSchema,
} from '../validators/auth.validator.js';

const router = Router();

router.post('/register', authLimiter, validateBody(registerSchema), registerController);
router.post('/login', loginLimiter, validateBody(loginSchema), loginController);
router.get('/google/init', authLimiter, googleInitController);
router.get('/google/callback', oauthCallbackLimiter, googleCallbackGetController);
router.post('/refresh', enforceSameOrigin, refreshLimiter, csrfProtection, refreshController);
router.post('/logout', enforceSameOrigin, logoutLimiter, csrfProtection, logoutController);
router.post(
  '/logout-all',
  authenticate,
  enforceSameOrigin,
  refreshLimiter,
  csrfProtection,
  logoutAllController
);
router.post(
  '/verify-email',
  authLimiter,
  validateBody(verifyEmailSchema),
  verifyEmailController
);
router.post(
  '/resend-verification',
  authLimiter,
  validateBody(resendVerificationSchema),
  resendVerificationController
);
router.post(
  '/request-password-reset',
  resetLimiter,
  validateBody(requestPasswordResetSchema),
  requestPasswordResetController
);
router.post(
  '/reset-password',
  resetLimiter,
  validateBody(resetPasswordSchema),
  resetPasswordController
);
router.post(
  '/set-password',
  authenticate,
  enforceSameOrigin,
  authLimiter,
  csrfProtection,
  validateBody(setPasswordSchema),
  setPasswordController
);
router.post(
  '/request-otp',
  otpRequestLimiter,
  validateBody(requestLoginOtpSchema),
  requestLoginOtpController
);
router.post(
  '/verify-otp',
  otpVerifyLimiter,
  validateBody(verifyLoginOtpSchema),
  verifyLoginOtpController
);
router.post(
  '/login-otp',
  otpLoginLimiter,
  validateBody(loginOtpSchema),
  loginOtpController
);

router.get('/me', authenticate, meController);
router.post(
  '/phone/send-otp',
  authenticate,
  enforceSameOrigin,
  otpLimiter,
  csrfProtection,
  validateBody(sendOtpSchema),
  sendPhoneOtpController
);
router.post(
  '/phone/verify-otp',
  authenticate,
  enforceSameOrigin,
  otpLimiter,
  csrfProtection,
  validateBody(verifyOtpSchema),
  verifyPhoneOtpController
);

export default router;
