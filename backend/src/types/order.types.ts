export interface OrderSummaryDTO {
  _id: string;
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  currency: string;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  couponCode: string | null;
  couponDiscountAmount: number;
  couponSnapshot: unknown;
  shippingFullName: string;
  shippingPhone: string;
  shippingLine1: string;
  shippingLine2: string | null;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  shippingCountry: string;
  paidAt: string | null;
  placedAt: string;
  createdAt: string;
  updatedAt: string;
  paymentStatus?: string | null;
}

export interface OrderDetailDTO {
  order: OrderSummaryDTO & {
    paymentStatus: string | null;
  };
  items: OrderItemDTO[];
}

export interface OrderItemDTO {
  _id: string;
  orderId: string;
  productId: string;
  variantId: string;
  sku: string;
  productName: string;
  size: string;
  color: string;
  thumbnailUrl: string | null;
  originalPrice: number;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderTimelineEntryDTO {
  _id: string;
  fromStatus: string;
  toStatus: string;
  triggeredBy: string;
  trigger: string;
  createdAt: string;
}
