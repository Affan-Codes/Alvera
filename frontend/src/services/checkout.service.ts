import { orderApi } from "@/api/order.api";
import { paymentApi } from "@/api/payment.api";
import type {
  CreateOrderPayload,
  CreateRazorpayOrderResponse,
  VerifyPaymentPayload,
  VerifyPaymentResponse,
} from "@/types";

export const checkoutService = {
  createOrder(payload: CreateOrderPayload, idempotencyKey: string) {
    return orderApi.createOrder(payload, idempotencyKey);
  },

  createRazorpayOrder(orderId: string): Promise<CreateRazorpayOrderResponse> {
    return paymentApi.createRazorpayOrder(
      { orderId },
      `payment-init-${orderId}`
    );
  },

  verifyPayment(payload: VerifyPaymentPayload): Promise<VerifyPaymentResponse> {
    return paymentApi.verifyPayment(
      payload,
      `payment-verify-${payload.razorpayOrderId}-${payload.razorpayPaymentId}`
    );
  },
};
