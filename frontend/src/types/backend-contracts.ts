import type { AdminSubRole } from "./admin.types";

export const USER_ROLE = {
  CUSTOMER: "CUSTOMER",
  ADMIN: "ADMIN",
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

export const ORDER_STATUS = {
  PENDING_PAYMENT: "PENDING_PAYMENT",
  PAYMENT_FAILED: "PAYMENT_FAILED",
  CONFIRMED: "CONFIRMED",
  PROCESSING: "PROCESSING",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
  RETURN_REQUESTED: "RETURN_REQUESTED",
  RETURNED: "RETURNED",
  REFUND_INITIATED: "REFUND_INITIATED",
  REFUND_COMPLETED: "REFUND_COMPLETED",
} as const;

export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

export const ORDER_ALLOWED_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> =
  {
    PENDING_PAYMENT: [
      ORDER_STATUS.CONFIRMED,
      ORDER_STATUS.PAYMENT_FAILED,
      ORDER_STATUS.CANCELLED,
    ],
    PAYMENT_FAILED: [ORDER_STATUS.PENDING_PAYMENT, ORDER_STATUS.CANCELLED],
    CONFIRMED: [ORDER_STATUS.PROCESSING, ORDER_STATUS.REFUND_INITIATED],
    PROCESSING: [ORDER_STATUS.SHIPPED, ORDER_STATUS.REFUND_INITIATED],
    SHIPPED: [ORDER_STATUS.DELIVERED, ORDER_STATUS.RETURN_REQUESTED],
    DELIVERED: [ORDER_STATUS.RETURN_REQUESTED],
    CANCELLED: [],
    RETURN_REQUESTED: [ORDER_STATUS.RETURNED, ORDER_STATUS.CANCELLED],
    RETURNED: [ORDER_STATUS.REFUND_INITIATED],
    REFUND_INITIATED: [ORDER_STATUS.REFUND_COMPLETED],
    REFUND_COMPLETED: [],
  };

export const PAYMENT_STATUS = {
  PENDING_PROVIDER: "PENDING_PROVIDER",
  CREATED: "CREATED",
  AUTHORIZED: "AUTHORIZED",
  CAPTURED: "CAPTURED",
  FAILED: "FAILED",
  REFUND_PENDING: "REFUND_PENDING",
  REFUNDED: "REFUNDED",
} as const;

export type PaymentStatus = (typeof PAYMENT_STATUS)[keyof typeof PAYMENT_STATUS];

export const REFUND_STATUS = {
  INITIATED: "INITIATED",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
} as const;

export type RefundStatus = (typeof REFUND_STATUS)[keyof typeof REFUND_STATUS];

export const SHIPMENT_STATUS = {
  PENDING: "PENDING",
  CREATED: "CREATED",
  IN_TRANSIT: "IN_TRANSIT",
  SHIPPED: "SHIPPED",
  DELIVERED: "DELIVERED",
  RETURNED: "RETURNED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
} as const;

export type ShipmentStatus =
  (typeof SHIPMENT_STATUS)[keyof typeof SHIPMENT_STATUS];

export const REVIEW_STATUS = {
  PENDING: "PENDING",
  APPROVED: "APPROVED",
  REJECTED: "REJECTED",
} as const;

export type ReviewStatus = (typeof REVIEW_STATUS)[keyof typeof REVIEW_STATUS];

export interface BackendShippingAddress {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  pincode: string;
  country: string;
}

export interface BackendAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  phone: string | null;
  adminSubRole?: AdminSubRole | null;
}

export interface BackendOrderSummary {
  _id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  currency: string;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  shippingFullName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2?: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  shippingCountry: string;
  phoneVerifiedAt?: string;
  paidAt?: string;
  placedAt: string;
  createdAt: string;
  updatedAt: string;
  couponCode?: string | null;
  couponDiscountAmount: number;
  couponSnapshot?: unknown;
  paymentStatus?: string | null;
}

export interface BackendOrderItem {
  _id: string;
  orderId: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  thumbnailUrl?: string | null;
  originalPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface BackendCreateOrderRequest {
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
  addressId: string;
  couponCode?: string;
  clientTotals?: {
    subtotal: number;
    taxAmount: number;
    shippingAmount: number;
    totalAmount: number;
  };
}

export interface BackendCreateOrderResponse {
  orderId: string;
  orderNumber: string;
}

export interface BackendValidateCouponRequest {
  couponCode: string;
  items: Array<{
    variantId: string;
    quantity: number;
  }>;
}

export interface BackendValidateCouponResponse {
  couponCode: string;
  discountAmount: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
}

export interface BackendCreateRazorpayOrderRequest {
  orderId: string;
}

export type BackendCreateRazorpayOrderStatus = PaymentStatus | "FREE_ORDER";

export interface BackendCreateRazorpayOrderResponse {
  providerOrderId: string | null;
  amount: number;
  currency: string;
  status: BackendCreateRazorpayOrderStatus;
}

export interface BackendVerifyPaymentRequest {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}

export interface BackendVerifyPaymentResponse {
  orderId: string;
  status: OrderStatus;
}

export interface BackendCheckoutConfigResponse {
  freeShippingThresholdRupees: number;
  flatShippingFeeRupees: number;
  taxRate: number;
}
