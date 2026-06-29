import mongoose, { Types } from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { USER_ROLES } from '../src/constants/auth.constants.js';
import { COUPON_TYPE } from '../src/constants/coupon.constants.js';
import { ADMIN_SUB_ROLES } from '../src/constants/rbac.constants.js';
import { AdminProfileModel } from '../src/models/adminProfile.model.js';
import { CouponModel } from '../src/models/coupon.model.js';
import { RefreshTokenModel } from '../src/models/refreshToken.model.js';
import { UserModel } from '../src/models/user.model.js';
import * as auditService from '../src/services/audit.service.js';
import {
  createAdminCoupon,
  updateAdminCoupon,
  updateUserRole,
  updateUserStatus,
} from '../src/services/admin.service.js';

function createMockSession() {
  return {
    withTransaction: vi.fn(async (callback: () => Promise<unknown>) => callback()),
    endSession: vi.fn(),
  };
}

function mockSelectSessionQuery<T>(value: T) {
  return {
    select: vi.fn().mockReturnThis(),
    session: vi.fn().mockResolvedValue(value),
  } as never;
}

function mockLeanQuery<T>(value: T) {
  return {
    lean: vi.fn().mockResolvedValue(value),
  } as never;
}

describe('admin service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('revokes sessions when user status changes', async () => {
    const userId = new Types.ObjectId();
    const session = createMockSession();
    const user = {
      _id: userId,
      role: USER_ROLES.CUSTOMER,
      status: 'ACTIVE',
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(UserModel, 'findById').mockImplementation(() => mockSelectSessionQuery(user));
    const userUpdateSpy = vi
      .spyOn(UserModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);
    const refreshUpdateSpy = vi
      .spyOn(RefreshTokenModel, 'updateMany')
      .mockResolvedValue({ modifiedCount: 2 } as never);
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);

    const result = await updateUserStatus(
      String(userId),
      {
        status: 'SUSPENDED',
        reason: 'Suspending this account for a valid admin reason.',
      },
      String(new Types.ObjectId()),
      ADMIN_SUB_ROLES.SUPER_ADMIN
    );

    expect(result).toEqual({
      id: String(userId),
      status: 'SUSPENDED',
    });
    expect(user.status).toBe('SUSPENDED');
    expect(user.save).toHaveBeenCalledWith({ session });
    expect(userUpdateSpy).toHaveBeenCalledWith(
      { _id: userId },
      { $inc: { sessionVersion: 1 } },
      { session }
    );
    expect(refreshUpdateSpy).toHaveBeenCalledWith(
      { userId, isRevoked: false },
      {
        $set: expect.objectContaining({
          isRevoked: true,
          revokedAt: expect.any(Date),
        }),
      },
      { session }
    );
  });

  it('revokes sessions when user role changes', async () => {
    const actorId = String(new Types.ObjectId());
    const userId = new Types.ObjectId();
    const session = createMockSession();
    const user = {
      _id: userId,
      role: USER_ROLES.CUSTOMER,
      save: vi.fn().mockResolvedValue(undefined),
    };

    vi.spyOn(mongoose, 'startSession').mockResolvedValue(session as never);
    vi.spyOn(AdminProfileModel, 'findOne').mockReturnValue(
      mockLeanQuery({ subRole: ADMIN_SUB_ROLES.SUPER_ADMIN })
    );
    vi.spyOn(UserModel, 'findById').mockImplementation(() => mockSelectSessionQuery(user));
    const adminProfileUpdateSpy = vi
      .spyOn(AdminProfileModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1, upsertedCount: 1 } as never);
    const userUpdateSpy = vi
      .spyOn(UserModel, 'updateOne')
      .mockResolvedValue({ modifiedCount: 1 } as never);
    const refreshUpdateSpy = vi
      .spyOn(RefreshTokenModel, 'updateMany')
      .mockResolvedValue({ modifiedCount: 3 } as never);
    vi.spyOn(auditService, 'writeAuditEvent').mockResolvedValue(undefined);

    const result = await updateUserRole(
      String(userId),
      {
        role: USER_ROLES.ADMIN,
        subRole: ADMIN_SUB_ROLES.CATALOG_ADMIN,
        reason: 'Promoting this user to handle catalog operations safely.',
      },
      actorId
    );

    expect(result).toEqual({
      id: String(userId),
      role: USER_ROLES.ADMIN,
    });
    expect(adminProfileUpdateSpy).toHaveBeenCalledWith(
      { userId },
      {
        $set: expect.objectContaining({
          subRole: ADMIN_SUB_ROLES.CATALOG_ADMIN,
          grantedBy: expect.any(Types.ObjectId),
          grantedAt: expect.any(Date),
        }),
      },
      { upsert: true, session }
    );
    expect(user.role).toBe(USER_ROLES.ADMIN);
    expect(user.save).toHaveBeenCalledWith({ session });
    expect(userUpdateSpy).toHaveBeenCalledWith(
      { _id: userId },
      { $inc: { sessionVersion: 1 } },
      { session }
    );
    expect(refreshUpdateSpy).toHaveBeenCalledWith(
      { userId, isRevoked: false },
      {
        $set: expect.objectContaining({
          isRevoked: true,
          revokedAt: expect.any(Date),
        }),
      },
      { session }
    );
  });

  it('blocks restricted coupon edits after first redemption', async () => {
    vi.spyOn(CouponModel, 'findById').mockResolvedValue({
      _id: new Types.ObjectId(),
      code: 'SAVE10',
      type: COUPON_TYPE.FLAT,
      usageCount: 1,
      save: vi.fn(),
    } as never);

    await expect(
      updateAdminCoupon(
        String(new Types.ObjectId()),
        { value: 200 },
        String(new Types.ObjectId())
      )
    ).rejects.toMatchObject({
      message: 'Only active state and expiry can be changed after the coupon has been used',
    });
  });

  it('converts coupon amounts to storage units on create', async () => {
    const couponId = new Types.ObjectId();
    const createdAt = new Date('2026-04-14T08:00:00.000Z');
    const updatedAt = new Date('2026-04-14T08:00:00.000Z');
    const createSpy = vi.spyOn(CouponModel, 'create').mockResolvedValue({
      _id: couponId,
      code: 'SAVE12',
      type: COUPON_TYPE.PERCENTAGE,
      value: 1250,
      minOrderValue: 50000,
      maxDiscountCap: 150000,
      globalUsageLimit: 25,
      perUserLimit: 2,
      usageCount: 0,
      isActive: true,
      expiresAt: null,
      createdAt,
      updatedAt,
      toObject: () => ({
        _id: couponId,
        code: 'SAVE12',
        type: COUPON_TYPE.PERCENTAGE,
        value: 1250,
        minOrderValue: 50000,
        maxDiscountCap: 150000,
        globalUsageLimit: 25,
        perUserLimit: 2,
        usageCount: 0,
        isActive: true,
        expiresAt: null,
        createdAt,
        updatedAt,
      }),
    } as never);
    const auditSpy = vi
      .spyOn(auditService, 'writeAuditEvent')
      .mockResolvedValue(undefined);

    const result = await createAdminCoupon(
      {
        code: ' save12 ',
        type: COUPON_TYPE.PERCENTAGE,
        value: 12.5,
        minOrderValue: 500,
        maxDiscountCap: 1500,
        globalUsageLimit: 25,
        perUserLimit: 2,
        expiresAt: null,
        isActive: true,
      },
      String(new Types.ObjectId())
    );

    expect(createSpy).toHaveBeenCalledWith({
      code: 'SAVE12',
      type: COUPON_TYPE.PERCENTAGE,
      value: 1250,
      minOrderValue: 50000,
      maxDiscountCap: 150000,
      globalUsageLimit: 25,
      perUserLimit: 2,
      expiresAt: null,
      isActive: true,
    });
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'ADMIN_COUPON_CREATED',
        entityType: 'COUPON',
        entityId: String(couponId),
      })
    );
    expect(result).toEqual(
      expect.objectContaining({
        id: String(couponId),
        code: 'SAVE12',
        type: COUPON_TYPE.PERCENTAGE,
        value: 12.5,
        minOrderValue: 500,
        maxDiscountCap: 1500,
      })
    );
  });
});
