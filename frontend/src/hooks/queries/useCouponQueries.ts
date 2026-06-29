import { useQuery } from "@tanstack/react-query";
import { couponService } from "@/services/coupon.service";
import { queryKeys } from "@/utils/queryKeys";
import type { ValidateCouponPayload } from "@/types";

export function useCouponPreviewQuery(payload: ValidateCouponPayload | null) {
  return useQuery({
    queryKey: queryKeys.coupons.preview(payload?.couponCode ?? "", payload?.items ?? []),
    queryFn: () => couponService.validateCoupon(payload as ValidateCouponPayload),
    enabled: Boolean(payload && payload.couponCode.trim().length > 0 && payload.items.length > 0),
    retry: false,
  });
}
