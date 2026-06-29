import { adminApi } from "@/api/admin.api";
import { inventoryApi } from "@/api/inventory.api";
import { productApi } from "@/api/product.api";
import { refundApi } from "@/api/refund.api";
import { reviewApi } from "@/api/review.api";
import type {
  AdjustInventoryPayload,
  CreateAdminCouponPayload,
  ArchiveProductPayload,
  CreateProductPayload,
  CreateRefundPayload,
  CreateVariantPayload,
  ForceOrderStatusPayload,
  ModerateReviewPayload,
  UpdateProductPayload,
  UpdateUserRolePayload,
  UpdateUserStatusPayload,
  ReconcilePayload,
  UpdateAdminCouponPayload,
  UpdateVariantPayload,
} from "@/types";

export const adminService = {
  getDashboardMetrics: (params?: {
    period?: "today" | "weekly" | "monthly" | "30d" | "all" | "custom";
    dateFrom?: string;
    dateTo?: string;
  }) => adminApi.getDashboardMetrics(params),
  listPendingReviews: (page = 1, limit = 10) =>
    reviewApi.listPendingReviews({ page, limit }),
  moderateReview: (reviewId: string, payload: ModerateReviewPayload) =>
    reviewApi.moderateReview(reviewId, payload),
  adjustInventory: (variantId: string, payload: AdjustInventoryPayload) =>
    inventoryApi.adjustInventory(variantId, payload),
  createRefund: (orderId: string, payload: CreateRefundPayload) =>
    refundApi.createRefund(orderId, payload),
  listAdminUsers: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    role?: string;
  }) => adminApi.listUsers(params),
  getAdminUser: (userId: string) => adminApi.getUser(userId),
  updateUserStatus: (userId: string, payload: UpdateUserStatusPayload) =>
    adminApi.updateUserStatus(userId, payload),
  updateUserRole: (userId: string, payload: UpdateUserRolePayload) =>
    adminApi.updateUserRole(userId, payload),
  listAdminProducts: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    isActive?: boolean;
    isArchived?: boolean;
  }) => adminApi.listProducts(params),
  getAdminProduct: (productId: string) => adminApi.getProduct(productId),
  updateProduct: (productId: string, payload: UpdateProductPayload) =>
    adminApi.updateProduct(productId, payload),
  archiveProduct: (productId: string, payload: ArchiveProductPayload) =>
    adminApi.archiveProduct(productId, payload),
  listAdminOrders: (params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => adminApi.listOrders(params),
  getAdminOrder: (orderId: string) => adminApi.getOrder(orderId),
  forceOrderStatus: (orderId: string, payload: ForceOrderStatusPayload) =>
    adminApi.forceOrderStatus(orderId, payload),
  listAdminInventory: (params?: {
    page?: number;
    limit?: number;
    lowStockOnly?: boolean;
    search?: string;
  }) => adminApi.listInventory(params),
  listAuditEvents: (params?: {
    page?: number;
    limit?: number;
    eventType?: string;
    entityType?: string;
    actorId?: string;
    dateFrom?: string;
    dateTo?: string;
  }) => adminApi.listAuditEvents(params),
  listAdminCoupons: (params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    type?: string;
  }) => adminApi.listCoupons(params),
  createAdminCoupon: (payload: CreateAdminCouponPayload) =>
    adminApi.createCoupon(payload),
  updateAdminCoupon: (couponId: string, payload: UpdateAdminCouponPayload) =>
    adminApi.updateCoupon(couponId, payload),
  getVariantUploadSignature: (payload: { productId: string; variantId: string }) =>
    adminApi.getVariantUploadSignature(payload),
  reconcilePayments: (payload: ReconcilePayload = {}) =>
    adminApi.reconcilePayments(payload),
  reconcileShipments: (payload: ReconcilePayload = {}) =>
    adminApi.reconcileShipments(payload),
  createProduct: (payload: CreateProductPayload) => productApi.createProduct(payload),
  createVariant: (productId: string, payload: CreateVariantPayload) =>
    productApi.createVariant(productId, payload),
  updateVariant: (productId: string, variantId: string, payload: UpdateVariantPayload) =>
    productApi.updateVariant(productId, variantId, payload),
  deleteVariant: (productId: string, variantId: string, payload: { reason: string }) =>
    productApi.deleteVariant(productId, variantId, payload),
};
