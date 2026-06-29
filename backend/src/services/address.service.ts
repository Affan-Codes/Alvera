import mongoose, { Types, type ClientSession } from 'mongoose';
import { ORDER_STATUS, type OrderStatus } from '../constants/order.constants.js';
import { AddressModel } from '../models/address.model.js';
import { OrderModel } from '../models/order.model.js';
import { UserModel } from '../models/user.model.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import type {
  CreateAddressInput,
  UpdateAddressInput,
} from '../validators/address.validator.js';
import { hashString } from '../utils/crypto.js';
import { writeAuditEvent } from './audit.service.js';

const INDIAN_COUNTRY_CODE = 'IN';
const INDIAN_PINCODE_REGEX = /^\d{6}$/;
const MAX_ADDRESSES_PER_USER = 10;
const ADDRESS_LOCK_ORDER_STATUSES: OrderStatus[] = [
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.SHIPPED,
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.RETURN_REQUESTED,
  ORDER_STATUS.RETURNED,
];

interface DuplicateKeyErrorLike {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

interface AddressView {
  id: string;
  fullName: string;
  phone: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  district: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface DefaultProjection {
  _id: Types.ObjectId;
  isDefault: boolean;
}

interface ActiveOrderMatchProjection {
  _id: Types.ObjectId;
}

function normalizeCountry(country: string): string {
  return country.trim().toUpperCase();
}

function normalizeLine2(line2: string | null | undefined): string | null {
  if (line2 === undefined || line2 === null) return null;
  const next = line2.trim();
  return next.length > 0 ? next : null;
}

function normalizeLandmark(landmark: string | null | undefined): string | null {
  if (landmark === undefined || landmark === null) return null;
  const next = landmark.trim();
  return next.length > 0 ? next : null;
}

function normalizeDistrict(district: string | null | undefined): string | null {
  if (district === undefined || district === null) return null;
  const next = district.trim();
  return next.length > 0 ? next : null;
}

function validatePincodeForCountry(pincode: string, country: string): void {
  if (normalizeCountry(country) !== INDIAN_COUNTRY_CODE) {
    return;
  }

  if (!INDIAN_PINCODE_REGEX.test(pincode.trim())) {
    throw new ValidationError('Pincode must be a 6-digit number for country IN');
  }
}

function toAddressView(address: {
  _id: Types.ObjectId;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  landmark?: string | null;
  district?: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): AddressView {
  return {
    id: String(address._id),
    fullName: address.fullName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? null,
    landmark: address.landmark ?? null,
    district: address.district ?? null,
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    country: address.country,
    isDefault: address.isDefault,
    createdAt: address.createdAt,
    updatedAt: address.updatedAt,
  };
}

function isDuplicateKeyError(error: unknown): error is DuplicateKeyErrorLike {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as DuplicateKeyErrorLike;
  return candidate.code === 11000;
}

function mapAddressDuplicateError(error: unknown): never {
  if (!isDuplicateKeyError(error)) {
    throw error;
  }

  const keyPattern = error.keyPattern ?? {};
  if ('userId' in keyPattern && 'isDefault' in keyPattern) {
    throw new ConflictError('Default address conflict, please retry');
  }

  throw new ConflictError('Address conflict');
}

async function assertActiveUser(
  userId: string,
  session?: ClientSession
): Promise<Types.ObjectId> {
  const query = UserModel.findOne({
    _id: userId,
    status: 'ACTIVE',
  })
    .select('_id')
    .lean();

  if (session) {
    query.session(session);
  }

  const user = await query;
  if (!user) {
    throw new NotFoundError('User not found');
  }

  return user._id;
}

async function ensureSingleDefaultAddress(
  userId: Types.ObjectId,
  session: ClientSession
): Promise<void> {
  const addresses = await AddressModel.find({ userId })
    .select('_id isDefault')
    .sort({ createdAt: 1 })
    .session(session)
    .lean<DefaultProjection[]>();

  if (addresses.length === 0) {
    return;
  }

  const defaults = addresses.filter((address) => address.isDefault);
  if (defaults.length === 1) {
    return;
  }

  const keepDefaultId = defaults[0]?._id ?? addresses[0]?._id;
  if (!keepDefaultId) {
    throw new ValidationError('Address default resolution failed');
  }

  await AddressModel.updateMany(
    { userId },
    { $set: { isDefault: false } },
    { session }
  );
  await AddressModel.updateOne(
    { _id: keepDefaultId, userId },
    { $set: { isDefault: true } },
    { session }
  );
}

async function hasActiveOrderAddressReference(
  addressId: Types.ObjectId,
  session: ClientSession
): Promise<boolean> {
  const matchingOrder = await OrderModel.findOne({
    addressId,
    status: { $in: ADDRESS_LOCK_ORDER_STATUSES },
  })
    .select('_id')
    .session(session)
    .lean<ActiveOrderMatchProjection | null>();

  return matchingOrder !== null;
}

export async function listMyAddresses(userId: string): Promise<AddressView[]> {
  const ownerId = await assertActiveUser(userId);
  const addresses = await AddressModel.find({ userId: ownerId })
    .sort({ isDefault: -1, createdAt: -1 })
    .lean();

  return addresses.map((address) =>
    toAddressView({
      _id: address._id,
      fullName: address.fullName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2 ?? null,
      landmark: address.landmark ?? null,
      district: address.district ?? null,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
      country: address.country,
      isDefault: address.isDefault,
      createdAt: address.createdAt,
      updatedAt: address.updatedAt,
    })
  );
}

export async function createAddress(
  userId: string,
  input: CreateAddressInput
): Promise<AddressView> {
  validatePincodeForCountry(input.pincode, input.country);
  const session = await mongoose.startSession();
  try {
    const createdAddress = await session.withTransaction(async () => {
      const ownerId = await assertActiveUser(userId, session);
      const existingCount = await AddressModel.countDocuments({ userId: ownerId }).session(
        session
      );
      if (existingCount >= MAX_ADDRESSES_PER_USER) {
        throw new ValidationError(
          `You can save at most ${MAX_ADDRESSES_PER_USER} addresses`
        );
      }
      const shouldSetDefault = existingCount === 0 || input.isDefault === true;

      if (shouldSetDefault) {
        await AddressModel.updateMany(
          { userId: ownerId, isDefault: true },
          { $set: { isDefault: false } },
          { session }
        );
      }

      const created = await AddressModel.create(
        [
          {
            userId: ownerId,
            fullName: input.fullName.trim(),
            phone: input.phone.trim(),
            line1: input.line1.trim(),
            line2: normalizeLine2(input.line2),
            landmark: normalizeLandmark(input.landmark),
            district: normalizeDistrict(input.district),
            city: input.city.trim(),
            state: input.state.trim(),
            pincode: input.pincode.trim(),
            country: normalizeCountry(input.country),
            isDefault: shouldSetDefault,
          },
        ],
        { session }
      );

      const firstAddress = created[0];
      if (!firstAddress) {
        throw new ValidationError('Address creation failed');
      }

      await ensureSingleDefaultAddress(ownerId, session);
      return firstAddress.toObject();
    });

    if (!createdAddress) {
      throw new ValidationError('Address creation failed');
    }

    await writeAuditEvent({
      eventType: 'USER_ADDRESS_CREATED',
      actorId: userId,
      entityType: 'AUTH',
      entityId: String(createdAddress._id),
      payloadHash: hashString(
        JSON.stringify({
          city: createdAddress.city,
          state: createdAddress.state,
          country: createdAddress.country,
          isDefault: createdAddress.isDefault,
        })
      ),
      metadata: {
        isDefault: createdAddress.isDefault,
      },
    });

    return toAddressView({
      _id: createdAddress._id,
      fullName: createdAddress.fullName,
      phone: createdAddress.phone,
      line1: createdAddress.line1,
      line2: createdAddress.line2 ?? null,
      landmark: createdAddress.landmark ?? null,
      district: createdAddress.district ?? null,
      city: createdAddress.city,
      state: createdAddress.state,
      pincode: createdAddress.pincode,
      country: createdAddress.country,
      isDefault: createdAddress.isDefault,
      createdAt: createdAddress.createdAt,
      updatedAt: createdAddress.updatedAt,
    });
  } catch (error) {
    mapAddressDuplicateError(error);
  } finally {
    await session.endSession();
  }
}

export async function updateAddress(
  userId: string,
  addressId: string,
  input: UpdateAddressInput
): Promise<AddressView> {
  const session = await mongoose.startSession();
  try {
    const updatedAddress = await session.withTransaction(async () => {
      const ownerId = await assertActiveUser(userId, session);
      const address = await AddressModel.findOne({
        _id: addressId,
        userId: ownerId,
      }).session(session);

      if (!address) {
        throw new NotFoundError('Address not found');
      }

      const isLocked = await hasActiveOrderAddressReference(address._id, session);
      if (isLocked) {
        throw new ConflictError(
          'This address is used by an active order and cannot be modified'
        );
      }

      const nextCountry =
        input.country !== undefined ? normalizeCountry(input.country) : address.country;
      const nextPincode =
        input.pincode !== undefined ? input.pincode.trim() : address.pincode;
      validatePincodeForCountry(nextPincode, nextCountry);

      if (input.isDefault === false && address.isDefault) {
        throw new ValidationError('Default address cannot be unset directly');
      }

      if (input.fullName !== undefined) address.fullName = input.fullName.trim();
      if (input.phone !== undefined) address.phone = input.phone.trim();
      if (input.line1 !== undefined) address.line1 = input.line1.trim();
      if (input.line2 !== undefined) address.line2 = normalizeLine2(input.line2);
      if (input.landmark !== undefined) address.landmark = normalizeLandmark(input.landmark);
      if (input.district !== undefined) address.district = normalizeDistrict(input.district);
      if (input.city !== undefined) address.city = input.city.trim();
      if (input.state !== undefined) address.state = input.state.trim();
      if (input.pincode !== undefined) address.pincode = nextPincode;
      if (input.country !== undefined) address.country = nextCountry;

      if (input.isDefault === true) {
        await AddressModel.updateMany(
          { userId: ownerId, _id: { $ne: address._id }, isDefault: true },
          { $set: { isDefault: false } },
          { session }
        );
        address.isDefault = true;
      }

      await address.save({ session });
      await ensureSingleDefaultAddress(ownerId, session);
      return address.toObject();
    });

    if (!updatedAddress) {
      throw new ValidationError('Address update failed');
    }

    await writeAuditEvent({
      eventType: 'USER_ADDRESS_UPDATED',
      actorId: userId,
      entityType: 'AUTH',
      entityId: String(updatedAddress._id),
      payloadHash: hashString(
        JSON.stringify({
          isDefault: updatedAddress.isDefault,
          city: updatedAddress.city,
          state: updatedAddress.state,
        })
      ),
      metadata: {
        isDefault: updatedAddress.isDefault,
      },
    });

    return toAddressView({
      _id: updatedAddress._id,
      fullName: updatedAddress.fullName,
      phone: updatedAddress.phone,
      line1: updatedAddress.line1,
      line2: updatedAddress.line2 ?? null,
      landmark: updatedAddress.landmark ?? null,
      district: updatedAddress.district ?? null,
      city: updatedAddress.city,
      state: updatedAddress.state,
      pincode: updatedAddress.pincode,
      country: updatedAddress.country,
      isDefault: updatedAddress.isDefault,
      createdAt: updatedAddress.createdAt,
      updatedAt: updatedAddress.updatedAt,
    });
  } catch (error) {
    mapAddressDuplicateError(error);
  } finally {
    await session.endSession();
  }
}

export async function setDefaultAddress(
  userId: string,
  addressId: string
): Promise<AddressView> {
  const session = await mongoose.startSession();
  try {
    const result = await session.withTransaction(async () => {
      const ownerId = await assertActiveUser(userId, session);
      const address = await AddressModel.findOne({
        _id: addressId,
        userId: ownerId,
      }).session(session);

      if (!address) {
        throw new NotFoundError('Address not found');
      }

      await AddressModel.updateMany(
        { userId: ownerId, isDefault: true },
        { $set: { isDefault: false } },
        { session }
      );

      address.isDefault = true;
      await address.save({ session });
      await ensureSingleDefaultAddress(ownerId, session);
      return address.toObject();
    });

    if (!result) {
      throw new ValidationError('Failed to set default address');
    }

    await writeAuditEvent({
      eventType: 'USER_ADDRESS_DEFAULT_UPDATED',
      actorId: userId,
      entityType: 'AUTH',
      entityId: String(result._id),
      payloadHash: hashString(String(result._id)),
      metadata: {
        isDefault: true,
      },
    });

    return toAddressView({
      _id: result._id,
      fullName: result.fullName,
      phone: result.phone,
      line1: result.line1,
      line2: result.line2 ?? null,
      landmark: result.landmark ?? null,
      district: result.district ?? null,
      city: result.city,
      state: result.state,
      pincode: result.pincode,
      country: result.country,
      isDefault: result.isDefault,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    });
  } catch (error) {
    mapAddressDuplicateError(error);
  } finally {
    await session.endSession();
  }
}

export async function deleteAddress(userId: string, addressId: string): Promise<void> {
  const session = await mongoose.startSession();
  try {
    const deletedDefaultAddressId = await session.withTransaction(async () => {
      const ownerId = await assertActiveUser(userId, session);
      const address = await AddressModel.findOne({
        _id: addressId,
        userId: ownerId,
      }).session(session);

      if (!address) {
        throw new NotFoundError('Address not found');
      }

      const hasActiveReference = await hasActiveOrderAddressReference(
        address._id,
        session
      );

      if (hasActiveReference) {
        throw new ConflictError('Address is referenced by an active order');
      }

      const wasDefault = address.isDefault;
      const deletedId = String(address._id);
      await address.deleteOne({ session });

      if (wasDefault) {
        const replacement = await AddressModel.findOne({ userId: ownerId })
          .sort({ createdAt: 1 })
          .session(session);
        if (replacement) {
          replacement.isDefault = true;
          await replacement.save({ session });
        }
      } else {
        await ensureSingleDefaultAddress(ownerId, session);
      }

      return deletedId;
    });

    if (!deletedDefaultAddressId) {
      throw new ValidationError('Address deletion failed');
    }

    await writeAuditEvent({
      eventType: 'USER_ADDRESS_DELETED',
      actorId: userId,
      entityType: 'AUTH',
      entityId: deletedDefaultAddressId,
      payloadHash: hashString(deletedDefaultAddressId),
      metadata: {},
    });
  } finally {
    await session.endSession();
  }
}
