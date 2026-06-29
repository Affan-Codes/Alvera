import { Router } from 'express';
import {
  changePasswordController,
  createAvatarUploadSignatureController,
  deleteAvatarController,
  getMeController,
  updateAvatarController,
  updateMeController,
} from '../controllers/user.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { csrfProtection } from '../middlewares/csrf.middleware.js';
import { avatarSignatureLimiter } from '../middlewares/rateLimiters.js';
import { enforceSameOrigin } from '../middlewares/sameOrigin.middleware.js';
import { validateBody } from '../middlewares/validate.js';
import {
  changePasswordSchema,
  createAvatarUploadSignatureSchema,
  updateAvatarSchema,
  updateMeSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', getMeController);
router.patch(
  '/me',
  enforceSameOrigin,
  csrfProtection,
  validateBody(updateMeSchema),
  updateMeController
);
router.patch(
  '/me/change-password',
  enforceSameOrigin,
  csrfProtection,
  validateBody(changePasswordSchema),
  changePasswordController
);
router.patch(
  '/change-password',
  enforceSameOrigin,
  csrfProtection,
  validateBody(changePasswordSchema),
  changePasswordController
);
router.post(
  '/me/avatar/upload-signature',
  enforceSameOrigin,
  csrfProtection,
  avatarSignatureLimiter,
  validateBody(createAvatarUploadSignatureSchema),
  createAvatarUploadSignatureController
);
router.patch(
  '/me/avatar',
  enforceSameOrigin,
  csrfProtection,
  validateBody(updateAvatarSchema),
  updateAvatarController
);
router.delete('/me/avatar', enforceSameOrigin, csrfProtection, deleteAvatarController);

export default router;
