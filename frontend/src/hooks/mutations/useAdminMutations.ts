import { useMutation, useQueryClient } from "@tanstack/react-query";
import { adminService } from "@/services/admin.service";
import { queryKeys } from "@/utils/queryKeys";
import type {
  AdjustInventoryPayload,
  ArchiveProductPayload,
  CreateAdminCouponPayload,
  CreateProductPayload,
  CreateRefundPayload,
  CreateVariantPayload,
  ForceOrderStatusPayload,
  ModerateReviewPayload,
  ReconcilePayload,
  UpdateAdminCouponPayload,
  UpdateProductPayload,
  UpdateUserRolePayload,
  UpdateUserStatusPayload,
  UpdateVariantPayload,
} from "@/types";
import { toast } from "@/utils/toast";

function notifyMutationError(error: unknown) {
  const message = error instanceof Error ? error.message : "Something went wrong";
  toast.error("Action failed", message);
}

export function useModerateReviewMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      reviewId,
      payload,
    }: {
      reviewId: string;
      payload: ModerateReviewPayload;
    }) => adminService.moderateReview(reviewId, payload),
    onSuccess: async (review) => {
      toast.success("Review moderated", `Review marked ${review.status.toLowerCase()}.`);
      const productId = String(review.productId);
      await queryClient.invalidateQueries({ queryKey: queryKeys.reviews.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.products.detail(productId),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
    },
    onError: notifyMutationError,
  });
}

export function useAdjustInventoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      variantId,
      payload,
    }: {
      variantId: string;
      payload: AdjustInventoryPayload;
    }) => adminService.adjustInventory(variantId, payload),
    onSuccess: async (result) => {
      toast.success("Inventory updated", `Current stock is ${result.newStock}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.inventory() }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
      ]);
    },
    onError: notifyMutationError,
  });
}

export function useCreateRefundMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: CreateRefundPayload;
    }) => adminService.createRefund(orderId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Refund initiated", `Refund request for order ${variables.orderId} created.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.orders.detail(variables.orderId),
      });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.shipments.detail(variables.orderId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useReconcilePaymentsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ReconcilePayload) => adminService.reconcilePayments(payload),
    onSuccess: async () => {
      toast.success("Payments reconciled", "Payment reconciliation completed.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.shipments.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
    onError: notifyMutationError,
  });
}

export function useReconcileShipmentsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ReconcilePayload) => adminService.reconcileShipments(payload),
    onSuccess: async () => {
      toast.success("Shipments reconciled", "Shipment reconciliation completed.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.orders.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.shipments.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
    },
    onError: notifyMutationError,
  });
}

export function useCreateProductMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateProductPayload) => adminService.createProduct(payload),
    onSuccess: async () => {
      toast.success("Product created", "Catalog item created successfully.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.products.all });
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.products() });
    },
    onError: notifyMutationError,
  });
}

export function useCreateVariantMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: CreateVariantPayload;
    }) => adminService.createVariant(productId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Variant created", "Product variant created successfully.");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.products.detail(variables.productId),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.products.lists() });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.product(variables.productId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useUpdateUserStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: UpdateUserStatusPayload;
    }) => adminService.updateUserStatus(userId, payload),
    onSuccess: async (_, variables) => {
      toast.success("User status updated", "User status has been updated.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.users() });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.user(variables.userId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      userId,
      payload,
    }: {
      userId: string;
      payload: UpdateUserRolePayload;
    }) => adminService.updateUserRole(userId, payload),
    onSuccess: async (_, variables) => {
      toast.success("User role updated", "User role has been updated.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.users() });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.user(variables.userId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useUpdateProductMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: UpdateProductPayload;
    }) => adminService.updateProduct(productId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Product updated", "Product details updated.");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.product(variables.productId),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.products() });
    },
    onError: notifyMutationError,
  });
}

export function useArchiveProductMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      payload,
    }: {
      productId: string;
      payload: ArchiveProductPayload;
    }) => adminService.archiveProduct(productId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Product archived", "Product archived successfully.");
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.products() });
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.product(variables.productId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useForceOrderStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orderId,
      payload,
    }: {
      orderId: string;
      payload: ForceOrderStatusPayload;
    }) => adminService.forceOrderStatus(orderId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Order status updated", "Order status updated.");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.order(variables.orderId),
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.orders() });
    },
    onError: notifyMutationError,
  });
}

export function useCreateAdminCouponMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateAdminCouponPayload) =>
      adminService.createAdminCoupon(payload),
    onSuccess: async (coupon) => {
      toast.success("Coupon created", `${coupon.code} is ready to use.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.coupons() });
    },
    onError: notifyMutationError,
  });
}

export function useUpdateAdminCouponMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      couponId,
      payload,
    }: {
      couponId: string;
      payload: UpdateAdminCouponPayload;
    }) => adminService.updateAdminCoupon(couponId, payload),
    onSuccess: async (coupon) => {
      toast.success("Coupon updated", `${coupon.code} was updated successfully.`);
      await queryClient.invalidateQueries({ queryKey: queryKeys.admin.coupons() });
    },
    onError: notifyMutationError,
  });
}

export function useGetUploadSignatureMutation() {
  return useMutation({
    mutationFn: (payload: { productId: string; variantId: string }) =>
      adminService.getVariantUploadSignature(payload),
    onError: notifyMutationError,
  });
}

export function useUpdateVariantMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      variantId,
      payload,
    }: {
      productId: string;
      variantId: string;
      payload: UpdateVariantPayload;
    }) => adminService.updateVariant(productId, variantId, payload),
    onSuccess: async (_, variables) => {
      toast.success("Variant updated", "Variant details updated.");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.product(variables.productId),
      });
    },
    onError: notifyMutationError,
  });
}

export function useDeleteVariantMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      productId,
      variantId,
      reason,
    }: {
      productId: string;
      variantId: string;
      reason: string;
    }) =>
      adminService.deleteVariant(productId, variantId, {
        reason,
      }),
    onSuccess: async (_, variables) => {
      toast.success("Variant deleted", "Variant deleted successfully.");
      await queryClient.invalidateQueries({
        queryKey: queryKeys.admin.product(variables.productId),
      });
    },
    onError: notifyMutationError,
  });
}
