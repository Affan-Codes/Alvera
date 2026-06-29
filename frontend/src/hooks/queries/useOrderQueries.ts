import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { orderService } from "@/services/order.service";
import { queryKeys } from "@/utils/queryKeys";
import type {
  MyOrdersResponse,
  OrderDetailResponse,
  OrderTimelineEntry,
  Shipment,
} from "@/types";

export function useMyOrdersQuery(
  page = 1,
  limit = 20
): UseQueryResult<MyOrdersResponse> {
  return useQuery({
    queryKey: [...queryKeys.orders.list(), page, limit],
    queryFn: () => orderService.listMyOrders(page, limit),
    enabled: true,
    staleTime: 60 * 1000,
  });
}

export function useOrderDetailQuery(
  orderId: string | null
): UseQueryResult<OrderDetailResponse> {
  return useQuery({
    queryKey: queryKeys.orders.detail(orderId ?? ""),
    queryFn: () => orderService.getOrder(orderId ?? ""),
    enabled: Boolean(orderId),
    staleTime: 60 * 1000,
  });
}

export function useShipmentQuery(
  orderId: string | null
): UseQueryResult<Shipment | null> {
  return useQuery({
    queryKey: queryKeys.shipments.detail(orderId ?? ""),
    queryFn: () => orderService.getShipment(orderId ?? ""),
    enabled: Boolean(orderId),
    staleTime: 60 * 1000,
  });
}

export function useOrderTimelineQuery(
  orderId: string | null
): UseQueryResult<OrderTimelineEntry[]> {
  return useQuery({
    queryKey: queryKeys.orders.timeline(orderId ?? ""),
    queryFn: () => orderService.getOrderTimeline(orderId ?? ""),
    enabled: Boolean(orderId),
    staleTime: 30 * 1000,
  });
}
