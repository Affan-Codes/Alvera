export const COUPON_TYPE = {
  PERCENTAGE: 'PERCENTAGE',
  FLAT: 'FLAT',
} as const;

export type CouponType = (typeof COUPON_TYPE)[keyof typeof COUPON_TYPE];
