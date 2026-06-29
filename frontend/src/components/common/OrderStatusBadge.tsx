import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { OrderStatus } from '@/types';

interface StatusConfig {
  label: string;
  className: string;
}

const STATUS_CONFIG: Record<OrderStatus, StatusConfig> = {
  PENDING_PAYMENT: {
    label: 'Awaiting Payment',
    className: 'border-border/60 bg-transparent text-muted-foreground',
  },
  PAYMENT_FAILED: {
    label: 'Payment Failed',
    className:
      'border-[var(--color-state-error)]/30 bg-[var(--color-state-error-subtle)] text-[var(--color-state-error)]',
  },
  CONFIRMED: {
    label: 'Confirmed',
    className:
      'border-[var(--color-brand-primary)]/30 bg-[var(--color-brand-primary-subtle)] text-[var(--color-brand-primary)]',
  },
  PROCESSING: {
    label: 'Processing',
    className:
      'border-[var(--color-state-warning)]/30 bg-[var(--color-state-warning-subtle)] text-[var(--color-state-warning)]',
  },
  SHIPPED: {
    label: 'Shipped',
    className:
      'border-[var(--color-brand-secondary)]/30 bg-[var(--color-brand-secondary-subtle)] text-[var(--color-brand-secondary)]',
  },
  DELIVERED: {
    label: 'Delivered',
    className:
      'border-[var(--color-state-success)]/30 bg-[var(--color-state-success-subtle)] text-[var(--color-state-success)]',
  },
  CANCELLED: {
    label: 'Cancelled',
    className:
      'border-[var(--color-state-error)]/30 bg-[var(--color-state-error-subtle)] text-[var(--color-state-error)]',
  },
  RETURN_REQUESTED: {
    label: 'Return Requested',
    className:
      'border-[var(--color-state-warning)]/30 bg-[var(--color-state-warning-subtle)] text-[var(--color-state-warning)]',
  },
  RETURNED: {
    label: 'Returned',
    className: 'border-border/60 bg-transparent text-muted-foreground',
  },
  REFUND_INITIATED: {
    label: 'Refund Initiated',
    className:
      'border-[var(--color-state-warning)]/30 bg-[var(--color-state-warning-subtle)] text-[var(--color-state-warning)]',
  },
  REFUND_COMPLETED: {
    label: 'Refund Completed',
    className:
      'border-[var(--color-state-success)]/30 bg-[var(--color-state-success-subtle)] text-[var(--color-state-success)]',
  },
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config = STATUS_CONFIG[status] ?? {
    label: status.replaceAll('_', ' '),
    className: 'border-border/60 bg-transparent text-muted-foreground',
  };
  return (
    <Badge
      variant="outline"
      className={cn(
        'rounded-full px-3 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em]',
        config.className
      )}
    >
      {config.label}
    </Badge>
  );
}
