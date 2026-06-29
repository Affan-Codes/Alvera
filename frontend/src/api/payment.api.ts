import type {
  ApiEnvelope,
  CreateRazorpayOrderPayload,
  CreateRazorpayOrderResponse,
  VerifyPaymentPayload,
  VerifyPaymentResponse,
} from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const paymentApi = {
  async createRazorpayOrder(
    payload: CreateRazorpayOrderPayload,
    idempotencyKey: string
  ): Promise<CreateRazorpayOrderResponse> {
    const response = await apiClient.post<ApiEnvelope<CreateRazorpayOrderResponse>>(
      "/payments/razorpay/order",
      payload,
      {
        headers: { "Idempotency-Key": idempotencyKey },
      }
    );
    return unwrapEnvelope(response.data);
  },

  async verifyPayment(
    payload: VerifyPaymentPayload,
    idempotencyKey: string
  ): Promise<VerifyPaymentResponse> {
    const response = await apiClient.post<ApiEnvelope<VerifyPaymentResponse>>(
      "/payments/verify",
      payload,
      {
        headers: { "Idempotency-Key": idempotencyKey },
      }
    );
    return unwrapEnvelope(response.data);
  },
};
