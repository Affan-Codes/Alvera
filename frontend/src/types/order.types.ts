import type {
  BackendCreateOrderRequest,
  BackendCreateOrderResponse,
  BackendOrderItem,
  BackendOrderSummary,
  BackendShippingAddress,
} from "@/types/backend-contracts";

export type ShippingAddress = BackendShippingAddress;
export type OrderSummary = BackendOrderSummary;
export type OrderItem = BackendOrderItem;

export interface OrderDetailOrder extends BackendOrderSummary {
  paymentStatus: string | null;
}

export interface OrderDetailResponse {
  order: OrderDetailOrder;
  items: OrderItem[];
}

export interface CreateOrderItemInput {
  variantId: string;
  quantity: number;
}

export interface CreateOrderPayload {
  items: CreateOrderItemInput[];
  addressId: string;
  couponCode?: BackendCreateOrderRequest["couponCode"];
  clientTotals?: BackendCreateOrderRequest["clientTotals"];
}

export interface MyOrdersResponse {
  orders: OrderSummary[];
  total: number;
}

export interface OrderTimelineEntry {
  _id: string;
  fromStatus: string;
  toStatus: string;
  triggeredBy: string;
  trigger: string;
  createdAt: string;
}

export type CreateOrderResponse = BackendCreateOrderResponse;
