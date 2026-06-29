import { useMutation, useQueryClient } from "@tanstack/react-query";
import { checkoutService } from "@/services/checkout.service";
import { orderService } from "@/services/order.service";
import type { CreateOrderPayload } from "@/types";
import { queryKeys } from "@/utils/queryKeys";
import { toast } from "@/utils/toast";
import { getErrorMessage } from "@/utils/errors";

export function useCreateOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      idempotencyKey,
    }: {
      payload: CreateOrderPayload;
      idempotencyKey: string;
    }) => checkoutService.createOrder(payload, idempotencyKey),
    onSuccess: async (result) => {
      toast.success("Order created", `Order ${result.orderNumber} is ready for payment.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.detail(result.orderId),
      });
    },
  });
}

export function useCreateRazorpayOrderMutation() {
  return useMutation({
    mutationFn: (orderId: string) => checkoutService.createRazorpayOrder(orderId),
  });
}

export function useVerifyPaymentMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: checkoutService.verifyPayment,
    onSuccess: async (result) => {
      toast.success("Payment verified", "Your payment was captured successfully.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.detail(result.orderId),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.shipments.detail(result.orderId),
      });
    },
  });
}

export function useCancelOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => orderService.cancelOrder(orderId),
    onSuccess: async (_, orderId) => {
      toast.info("Order cancelled", "Your order has been cancelled.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.detail(orderId),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.timeline(orderId),
      });
    },
  });
}

export function useRequestReturnMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => orderService.requestReturn(orderId),
    onSuccess: async (_, orderId) => {
      toast.info("Return requested", "Your return request has been submitted.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.detail(orderId),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.timeline(orderId),
      });
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error);
      toast.error("Request failed", message);
    },
  });
}
