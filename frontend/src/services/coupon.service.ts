import { couponApi } from "@/api/coupon.api";
import type { ValidateCouponPayload, ValidateCouponResponse } from "@/types";

export const couponService = {
  validateCoupon: (payload: ValidateCouponPayload): Promise<ValidateCouponResponse> =>
    couponApi.validateCoupon(payload),
};
