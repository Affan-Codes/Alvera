import type {
  BackendCreateRazorpayOrderRequest,
  BackendCreateRazorpayOrderResponse,
  BackendCreateRazorpayOrderStatus,
  BackendVerifyPaymentRequest,
  BackendVerifyPaymentResponse,
} from "@/types/backend-contracts";

export type CreateRazorpayOrderPayload = BackendCreateRazorpayOrderRequest;

export type CreateRazorpayOrderStatus = BackendCreateRazorpayOrderStatus;
export type CreateRazorpayOrderResponse = BackendCreateRazorpayOrderResponse;

export type VerifyPaymentPayload = BackendVerifyPaymentRequest;
export type VerifyPaymentResponse = BackendVerifyPaymentResponse;
