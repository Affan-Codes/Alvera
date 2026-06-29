export {
  USER_ROLE,
  ORDER_STATUS,
  ORDER_ALLOWED_TRANSITIONS,
  PAYMENT_STATUS,
  REFUND_STATUS,
  SHIPMENT_STATUS,
  REVIEW_STATUS,
} from "@/types/backend-contracts";
export type {
  UserRole,
  OrderStatus,
  PaymentStatus,
  RefundStatus,
  ShipmentStatus,
  ReviewStatus,
} from "@/types/backend-contracts";

export const RECONCILIATION_SCOPE = {
  PAYMENTS: "PAYMENTS",
  SHIPMENTS: "SHIPMENTS",
} as const;

export type ReconciliationScope =
  (typeof RECONCILIATION_SCOPE)[keyof typeof RECONCILIATION_SCOPE];

export const RECONCILIATION_ACTION = {
  UPDATED: "UPDATED",
  FAILED: "FAILED",
  NOOP: "NOOP",
} as const;

export type ReconciliationAction =
  (typeof RECONCILIATION_ACTION)[keyof typeof RECONCILIATION_ACTION];
