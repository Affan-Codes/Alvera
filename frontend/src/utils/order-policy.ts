import { ORDER_STATUS } from '@/types/enums';
import type { OrderStatus } from '@/types/enums';

/**
 * Single source of truth for what actions a customer can take on an order.
 * Never scatter these checks inline across page components.
 */

export const CUSTOMER_CANCELLABLE_STATUSES = new Set<OrderStatus>([
  ORDER_STATUS.PENDING_PAYMENT,
  ORDER_STATUS.PAYMENT_FAILED,
]);

export const CUSTOMER_RETURNABLE_STATUSES = new Set<OrderStatus>([
  ORDER_STATUS.DELIVERED,
]);

// Refund requests are admin-initiated only in v1.
// This set is intentionally empty - do not show a customer refund button.
export const CUSTOMER_REFUNDABLE_STATUSES = new Set<OrderStatus>();

export function canCustomerCancel(status: OrderStatus): boolean {
  return CUSTOMER_CANCELLABLE_STATUSES.has(status);
}

export function canCustomerReturn(status: OrderStatus): boolean {
  return CUSTOMER_RETURNABLE_STATUSES.has(status);
}

export function canCustomerRequestRefund(status: OrderStatus): boolean {
  return CUSTOMER_REFUNDABLE_STATUSES.has(status);
}
