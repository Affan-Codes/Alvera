import { useQuery } from "@tanstack/react-query";
import { adminService } from "@/services/admin.service";
import { useAuthStore } from "@/state/auth.store";
import { queryKeys } from "@/utils/queryKeys";

export function useDashboardMetricsQuery(params?: {
  period?: "today" | "weekly" | "monthly" | "30d" | "all" | "custom";
  dateFrom?: string;
  dateTo?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.dashboard(params), sessionVersion],
    queryFn: () => adminService.getDashboardMetrics(params),
    enabled: true,
    staleTime: 60 * 1000,
  });
}

export function useAdminUsersQuery(params?: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  role?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.users(params), sessionVersion],
    queryFn: () => adminService.listAdminUsers(params),
    enabled: true,
    staleTime: 30 * 1000,
  });
}

export function useAdminUserQuery(userId?: string) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: userId ? [...queryKeys.admin.user(userId), sessionVersion] : [],
    queryFn: () => adminService.getAdminUser(userId!),
    enabled: Boolean(userId),
    staleTime: 30 * 1000,
  });
}

export function useAdminProductsQuery(params?: {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  isActive?: boolean;
  isArchived?: boolean;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.products(params), sessionVersion],
    queryFn: () => adminService.listAdminProducts(params),
    enabled: true,
    staleTime: 30 * 1000,
  });
}

export function useAdminProductQuery(productId?: string) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: productId ? [...queryKeys.admin.product(productId), sessionVersion] : [],
    queryFn: () => adminService.getAdminProduct(productId!),
    enabled: Boolean(productId),
    staleTime: 30 * 1000,
  });
}

export function useAdminOrdersQuery(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.orders(params), sessionVersion],
    queryFn: () => adminService.listAdminOrders(params),
    enabled: true,
    staleTime: 30 * 1000,
  });
}

export function useAdminOrderQuery(orderId?: string) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: orderId ? [...queryKeys.admin.order(orderId), sessionVersion] : [],
    queryFn: () => adminService.getAdminOrder(orderId!),
    enabled: Boolean(orderId),
    staleTime: 30 * 1000,
  });
}

export function useAdminInventoryQuery(params?: {
  page?: number;
  limit?: number;
  lowStockOnly?: boolean;
  search?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.inventory(params), sessionVersion],
    queryFn: () => adminService.listAdminInventory(params),
    enabled: true,
    staleTime: 30 * 1000,
    refetchInterval: 30 * 1000,
  });
}

export function useAuditEventsQuery(params?: {
  page?: number;
  limit?: number;
  eventType?: string;
  entityType?: string;
  actorId?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.audit(params), sessionVersion],
    queryFn: () => adminService.listAuditEvents(params),
    enabled: true,
    staleTime: 30 * 1000,
  });
}

export function useAdminCouponsQuery(params?: {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  type?: string;
}) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.admin.coupons(params), sessionVersion],
    queryFn: () => adminService.listAdminCoupons(params),
    enabled: true,
    staleTime: 30 * 1000,
  });
}

export function usePendingReviewsQuery(page = 1, limit = 10) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  return useQuery({
    queryKey: [...queryKeys.reviews.pending(page, limit), sessionVersion],
    queryFn: () => adminService.listPendingReviews(page, limit),
    enabled: true,
    staleTime: 30 * 1000,
  });
}
