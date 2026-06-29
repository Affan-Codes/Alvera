import type { Request, Response } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { UnauthorizedError } from '../utils/errors.js';
import {
  createAddress,
  deleteAddress,
  listMyAddresses,
  setDefaultAddress,
  updateAddress,
} from '../services/address.service.js';
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from '../validators/address.validator.js';

function getAuthenticatedUserId(req: Request): string {
  if (!req.user) {
    throw new UnauthorizedError('Authentication required');
  }

  return req.user.userId;
}

export const getMyAddressesController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const addresses = await listMyAddresses(userId);
    ApiResponse.success(res, addresses);
  }
);

export const createAddressController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const body = req.body as CreateAddressInput;
    const address = await createAddress(userId, body);
    ApiResponse.success(res, address, 201);
  }
);

export const updateAddressController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const addressId = String(req.params.id);
    const body = req.body as UpdateAddressInput;
    const address = await updateAddress(userId, addressId, body);
    ApiResponse.success(res, address);
  }
);

export const setDefaultAddressController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const addressId = String(req.params.id);
    const address = await setDefaultAddress(userId, addressId);
    ApiResponse.success(res, address);
  }
);

export const deleteAddressController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = getAuthenticatedUserId(req);
    const addressId = String(req.params.id);
    await deleteAddress(userId, addressId);
    ApiResponse.success(res, { message: 'Address deleted successfully' });
  }
);
