import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import type {
  AdminCoupon,
  AdminCouponListResponse,
  ApiEnvelope,
  AdminInventoryListResponse,
  AdminOrderDetail,
  AdminOrderListResponse,
  AdminProductDetail,
  AdminProductListResponse,
  AdminUserDetail,
  AdminUserListResponse,
  ArchiveProductPayload,
  AuditEventListResponse,
  DashboardMetrics,
  ForceOrderStatusPayload,
  ReconcilePayload,
  ReconciliationResult,
  CreateAdminCouponPayload,
  UpdateAdminCouponPayload,
  UpdateProductPayload,
  UpdateUserRolePayload,
  UpdateUserStatusPayload,
  VariantUploadSignature,
} from "@/types";

export const adminApi = {
  async getDashboardMetrics(params?: {
    period?: "today" | "weekly" | "monthly" | "30d" | "all" | "custom";
    dateFrom?: string;
    dateTo?: string;
  }): Promise<DashboardMetrics> {
    const response = await apiClient.get<ApiEnvelope<DashboardMetrics>>(
      "/admin/dashboard/metrics",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async listUsers(params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    role?: string;
  }): Promise<AdminUserListResponse> {
    const response = await apiClient.get<ApiEnvelope<AdminUserListResponse>>(
      "/admin/users",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async getUser(userId: string): Promise<AdminUserDetail> {
    const response = await apiClient.get<ApiEnvelope<AdminUserDetail>>(
      `/admin/users/${userId}`
    );
    return unwrapEnvelope(response.data);
  },

  async updateUserStatus(
    userId: string,
    payload: UpdateUserStatusPayload
  ): Promise<{ id: string; status: string }> {
    const response = await apiClient.patch<ApiEnvelope<{ id: string; status: string }>>(
      `/admin/users/${userId}/status`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async updateUserRole(
    userId: string,
    payload: UpdateUserRolePayload
  ): Promise<{ id: string; role: string }> {
    const response = await apiClient.patch<ApiEnvelope<{ id: string; role: string }>>(
      `/admin/users/${userId}/role`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async listProducts(params?: {
    page?: number;
    limit?: number;
    search?: string;
    category?: string;
    isActive?: boolean;
    isArchived?: boolean;
  }): Promise<AdminProductListResponse> {
    const response = await apiClient.get<ApiEnvelope<AdminProductListResponse>>(
      "/admin/products",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async getProduct(productId: string): Promise<AdminProductDetail> {
    const response = await apiClient.get<ApiEnvelope<AdminProductDetail>>(
      `/admin/products/${productId}`
    );
    return unwrapEnvelope(response.data);
  },

  async updateProduct(
    productId: string,
    payload: UpdateProductPayload
  ): Promise<AdminProductDetail["product"]> {
    const response = await apiClient.patch<ApiEnvelope<AdminProductDetail["product"]>>(
      `/admin/products/${productId}`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async archiveProduct(
    productId: string,
    payload: ArchiveProductPayload
  ): Promise<{ id: string; archived: boolean }> {
    const response = await apiClient.delete<ApiEnvelope<{ id: string; archived: boolean }>>(
      `/admin/products/${productId}`,
      { data: payload }
    );
    return unwrapEnvelope(response.data);
  },

  async listOrders(params?: {
    page?: number;
    limit?: number;
    status?: string;
    search?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AdminOrderListResponse> {
    const response = await apiClient.get<ApiEnvelope<AdminOrderListResponse>>(
      "/admin/orders",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async getOrder(orderId: string): Promise<AdminOrderDetail> {
    const response = await apiClient.get<ApiEnvelope<AdminOrderDetail>>(
      `/admin/orders/${orderId}`
    );
    return unwrapEnvelope(response.data);
  },

  async forceOrderStatus(
    orderId: string,
    payload: ForceOrderStatusPayload
  ): Promise<{ id: string; status: string }> {
    const response = await apiClient.patch<ApiEnvelope<{ id: string; status: string }>>(
      `/admin/orders/${orderId}/status`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async listInventory(params?: {
    page?: number;
    limit?: number;
    lowStockOnly?: boolean;
    search?: string;
  }): Promise<AdminInventoryListResponse> {
    const response = await apiClient.get<ApiEnvelope<AdminInventoryListResponse>>(
      "/admin/inventory",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async listAuditEvents(params?: {
    page?: number;
    limit?: number;
    eventType?: string;
    entityType?: string;
    actorId?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<AuditEventListResponse> {
    const response = await apiClient.get<ApiEnvelope<AuditEventListResponse>>(
      "/admin/audit-events",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async listCoupons(params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    type?: string;
  }): Promise<AdminCouponListResponse> {
    const response = await apiClient.get<ApiEnvelope<AdminCouponListResponse>>(
      "/admin/coupons",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async createCoupon(payload: CreateAdminCouponPayload): Promise<AdminCoupon> {
    const response = await apiClient.post<ApiEnvelope<AdminCoupon>>(
      "/admin/coupons",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async updateCoupon(
    couponId: string,
    payload: UpdateAdminCouponPayload
  ): Promise<AdminCoupon> {
    const response = await apiClient.patch<ApiEnvelope<AdminCoupon>>(
      `/admin/coupons/${couponId}`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async getVariantUploadSignature(payload: {
    productId: string;
    variantId: string;
  }): Promise<VariantUploadSignature> {
    const response = await apiClient.post<ApiEnvelope<VariantUploadSignature>>(
      "/admin/variants/upload-signature",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async reconcilePayments(
    payload: ReconcilePayload = {}
  ): Promise<ReconciliationResult> {
    const response = await apiClient.post<ApiEnvelope<ReconciliationResult>>(
      "/admin/reconcile/payments",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async reconcileShipments(
    payload: ReconcilePayload = {}
  ): Promise<ReconciliationResult> {
    const response = await apiClient.post<ApiEnvelope<ReconciliationResult>>(
      "/admin/reconcile/shipments",
      payload
    );
    return unwrapEnvelope(response.data);
  },
};
