import { OrderStatusBadge } from "@/components/common/OrderStatusBadge";
import type { OrderStatus } from "@/types";

export function StatusPill({ status }: { status: OrderStatus }) {
  return <OrderStatusBadge status={status} />;
}
