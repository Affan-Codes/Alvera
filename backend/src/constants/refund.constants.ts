export const REFUND_STATUS = {
  INITIATED: 'INITIATED',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
} as const;

export type RefundStatus = (typeof REFUND_STATUS)[keyof typeof REFUND_STATUS];

export const REFUND_ALLOWED_TRANSITIONS: Readonly<
  Record<RefundStatus, readonly RefundStatus[]>
> = {
  INITIATED: [REFUND_STATUS.COMPLETED, REFUND_STATUS.FAILED],
  COMPLETED: [],
  FAILED: [],
};
