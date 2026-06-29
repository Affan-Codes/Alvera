import type {
  ApiEnvelope,
  CreateOrderPayload,
  CreateOrderResponse,
  MyOrdersResponse,
  OrderDetailResponse,
  OrderTimelineEntry,
} from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const orderApi = {
  async createOrder(
    payload: CreateOrderPayload,
    idempotencyKey: string
  ): Promise<CreateOrderResponse> {
    const response = await apiClient.post<ApiEnvelope<CreateOrderResponse>>("/orders", payload, {
      headers: { "Idempotency-Key": idempotencyKey },
    });
    return unwrapEnvelope(response.data);
  },

  async listMyOrders(page = 1, limit = 20): Promise<MyOrdersResponse> {
    const response = await apiClient.get<ApiEnvelope<MyOrdersResponse>>("/orders/me", {
      params: { page, limit },
    });
    return unwrapEnvelope(response.data);
  },

  async getOrder(orderId: string): Promise<OrderDetailResponse> {
    const response = await apiClient.get<ApiEnvelope<OrderDetailResponse>>(`/orders/${orderId}`);
    return unwrapEnvelope(response.data);
  },

  async cancelOrder(orderId: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      `/orders/${orderId}/cancel`
    );
    return unwrapEnvelope(response.data);
  },

  async getOrderTimeline(orderId: string): Promise<OrderTimelineEntry[]> {
    const response = await apiClient.get<ApiEnvelope<{ timeline: OrderTimelineEntry[] }>>(
      `/orders/${orderId}/timeline`
    );
    return unwrapEnvelope(response.data).timeline;
  },

  async requestReturn(orderId: string): Promise<{ message: string }> {
    const response = await apiClient.post<ApiEnvelope<{ message: string }>>(
      `/orders/${orderId}/return-request`
    );
    return unwrapEnvelope(response.data);
  },
};
