import { motion } from 'framer-motion';
import { formatDate } from '@/utils/format';
import { cn } from '@/lib/utils';
import type { OrderTimelineEntry } from '@/types';

const STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: 'Awaiting Payment',
  PAYMENT_FAILED: 'Payment Failed',
  CONFIRMED: 'Confirmed',
  PROCESSING: 'Processing',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  RETURN_REQUESTED: 'Return Requested',
  RETURNED: 'Returned',
  REFUND_INITIATED: 'Refund Initiated',
  REFUND_COMPLETED: 'Refund Completed',
};

const TRIGGER_LABEL: Record<string, string> = {
  USER_CANCEL: 'Cancelled by customer',
  USER_RETURN_REQUEST: 'Return requested by customer',
  ADMIN_OVERRIDE: 'Updated by support team',
  PAYMENT_CAPTURE: 'Payment captured',
  PAYMENT_STOCK_CONFLICT: 'Stock conflict detected',
  WEBHOOK_PAYMENT_FAILED: 'Payment failed',
};

function labelForStatus(status: string): string {
  return STATUS_LABEL[status] ?? status.replaceAll('_', ' ');
}

function labelForTrigger(trigger: string | null | undefined): string | null {
  if (!trigger) return null;
  return TRIGGER_LABEL[trigger] ?? trigger.replaceAll('_', ' ');
}

interface OrderTimelineProps {
  entries: OrderTimelineEntry[];
  isLoading: boolean;
}

export function OrderTimeline({ entries, isLoading }: OrderTimelineProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="flex items-start gap-3 opacity-50">
            <div className="mt-1 h-2 w-2 shrink-0 rounded-full bg-border" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3.5 w-32 animate-pulse rounded-full bg-border/50" />
              <div className="h-2.5 w-20 animate-pulse rounded-full bg-border/30" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <p className="text-sm italic text-muted-foreground/50">No history recorded yet.</p>
    );
  }

  return (
    <ol className="relative space-y-0 pl-4">
      {/* Vertical line */}
      <div className="absolute bottom-2 left-[7px] top-2 w-px bg-gradient-to-b from-[var(--color-brand-primary)]/30 via-border/40 to-transparent" />

      {entries.map((entry, i) => {
        const triggerLabel = labelForTrigger(entry.trigger);
        const isLatest = i === entries.length - 1;

        return (
          <motion.li
            key={entry._id}
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3, delay: i * 0.05 }}
            className="relative pb-5 last:pb-0"
          >
            {/* Timeline dot */}
            <span
              className={cn(
                'absolute -left-4 top-1 flex h-3.5 w-3.5 items-center justify-center',
                isLatest && 'top-0.5'
              )}
            >
              {isLatest ? (
                <span className="relative flex h-3 w-3">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--color-brand-primary)] opacity-30" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-[var(--color-brand-primary)]" />
                </span>
              ) : (
                <span className="h-2 w-2 rounded-full bg-[var(--color-brand-primary)]/40 ring-2 ring-[var(--color-brand-primary)]/15" />
              )}
            </span>

            {/* Content */}
            <div className="pl-2">
              <p
                className={cn(
                  'text-sm font-medium leading-tight',
                  isLatest ? 'text-foreground' : 'text-muted-foreground'
                )}
              >
                {labelForStatus(entry.toStatus)}
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground/50">
                {formatDate(entry.createdAt)}
              </p>
              {triggerLabel && (
                <p className="mt-0.5 text-[10px] italic text-muted-foreground/40">
                  {triggerLabel}
                </p>
              )}
            </div>
          </motion.li>
        );
      })}
    </ol>
  );
}
