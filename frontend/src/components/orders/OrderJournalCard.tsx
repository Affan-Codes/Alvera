import { motion } from 'framer-motion';
import { formatDate, formatPaise } from '@/utils/format';
import { OrderStatusBadge } from '@/components/common/OrderStatusBadge';
import { staggerItem } from '@/utils/motion';
import { cn } from '@/lib/utils';
import type { OrderSummary } from '@/types';
import type { OrderStatus } from '@/types/enums';

interface OrderJournalCardProps {
  order: OrderSummary;
  isSelected: boolean;
  onClick: () => void;
}

export function OrderJournalCard({
  order,
  isSelected,
  onClick,
}: OrderJournalCardProps) {
  return (
    <motion.button
      variants={staggerItem}
      type="button"
      aria-label={`View details for order ${order.orderNumber}`}
      onClick={onClick}
      className={cn(
        'group relative w-full overflow-hidden rounded-[1.6rem] border text-left',
        'transition-all duration-200',
        'bg-card/80 backdrop-blur-sm',
        '[box-shadow:var(--shadow-sm)]',
        'border-border/50',
        'hover:border-[var(--color-brand-primary)]/30 hover:[box-shadow:var(--shadow-md)]',
        isSelected && [
          'border-[var(--color-brand-primary)]/60',
          'bg-[var(--color-brand-primary-subtle)]',
          '[box-shadow:0_0_0_1px_var(--color-brand-primary-muted),var(--shadow-md)]',
          'scale-[1.005]',
        ]
      )}
    >
      {/* Selected state: left accent rule */}
      <div
        className={cn(
          'absolute inset-y-0 left-0 w-0.5 rounded-r-full transition-all duration-300',
          isSelected
            ? 'bg-[var(--color-brand-primary)]'
            : 'bg-transparent group-hover:bg-[var(--color-brand-primary)]/30'
        )}
      />

      {/* Atmospheric glow on hover/select */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 transition-opacity duration-300',
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-60'
        )}
        style={{
          background:
            'radial-gradient(ellipse at 10% 50%, var(--color-auth-orb-brand), transparent 65%)',
        }}
      />

      <div className="relative flex items-center gap-4 p-4 sm:p-5">
        {/* Product thumbnail */}
        <OrderCardThumbnail order={order} />

        {/* Order info */}
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Order number + status */}
          <div className="flex items-start justify-between gap-2">
            <p
              className={cn(
                'font-[family-name:var(--font-display)] text-base font-semibold leading-tight',
                isSelected ? 'text-[var(--color-brand-primary)]' : 'text-foreground'
              )}
            >
              {order.orderNumber}
            </p>
            <div className="shrink-0">
              <OrderStatusBadge status={order.status as OrderStatus} />
            </div>
          </div>

          {/* Date */}
          <p className="text-[11px] text-muted-foreground/70">
            {formatDate(order.createdAt)}
          </p>

          {/* Price */}
          <p className="font-[family-name:var(--font-display)] text-xl font-semibold tabular-nums text-foreground">
            {formatPaise(order.totalAmount, order.currency)}
          </p>
        </div>
      </div>
    </motion.button>
  );
}

function OrderCardThumbnail({ order }: { order: OrderSummary }) {
  const parts = order.orderNumber.split('-');
  const prefix = parts[0] ?? 'ALV';
  const suffix = parts[parts.length - 1] ?? '?';

  return (
    <div
      className={cn(
        'relative h-[72px] w-[56px] shrink-0 overflow-hidden rounded-xl',
        'border border-border/30',
        'bg-gradient-to-br from-[var(--color-brand-primary)]/8 to-[var(--color-brand-secondary)]/8',
        'flex flex-col items-center justify-center gap-0.5'
      )}
    >
      <span className="font-[family-name:var(--font-display)] text-[8px] uppercase tracking-[0.2em] text-muted-foreground/40">
        {prefix}
      </span>
      <span className="font-[family-name:var(--font-display)] text-base font-semibold leading-none text-[var(--color-brand-primary)]/50">
        {suffix}
      </span>
      <span className="font-[family-name:var(--font-display)] text-[10px] text-[var(--color-brand-secondary)]/40">
        {'\u2726'}
      </span>
    </div>
  );
}
