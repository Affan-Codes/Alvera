import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import type { ApiEnvelope, ValidateCouponPayload, ValidateCouponResponse } from "@/types";

export const couponApi = {
  async validateCoupon(payload: ValidateCouponPayload): Promise<ValidateCouponResponse> {
    const response = await apiClient.post<ApiEnvelope<ValidateCouponResponse>>(
      "/coupons/validate",
      payload,
      {
        headers: { "X-Suppress-Error-Toast": "true" },
      }
    );
    return unwrapEnvelope(response.data);
  },
};
