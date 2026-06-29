import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import {
  changePassword,
  createMyAvatarUploadSignature,
  deleteMyAvatar,
  getMe,
  updateMe,
  updateMyAvatar,
} from '../services/user.service.js';
import type {
  ChangePasswordInput,
  UpdateAvatarInput,
  UpdateMeInput,
} from '../validators/user.validator.js';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) throw new UnauthorizedError('Authentication required');
  return req.user.userId;
}

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const profile = await getMe(userId);
  ApiResponse.success(res, profile);
});

export const updateMeController = asyncHandler(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const body = req.body as UpdateMeInput;
  const profile = await updateMe(userId, body);
  ApiResponse.success(res, profile);
});

export const changePasswordController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const body = req.body as ChangePasswordInput;
    await changePassword(userId, body);
    ApiResponse.success(res, { message: 'Password updated successfully' });
  }
);

export const createAvatarUploadSignatureController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const signature = await createMyAvatarUploadSignature(userId);
    ApiResponse.success(res, signature);
  }
);

export const updateAvatarController = asyncHandler(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const body = req.body as UpdateAvatarInput;
  const profile = await updateMyAvatar(userId, body);
  ApiResponse.success(res, profile);
});

export const deleteAvatarController = asyncHandler(async (req: Request, res: Response) => {
  const userId = getAuthenticatedUserId(req);
  const profile = await deleteMyAvatar(userId);
  ApiResponse.success(res, profile);
});
