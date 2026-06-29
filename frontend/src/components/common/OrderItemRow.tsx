import { formatPaise } from "@/utils/format";
import type { OrderItem } from "@/types";

interface OrderItemRowProps {
  item: OrderItem;
  currency: string;
}

export function OrderItemRow({ item, currency }: OrderItemRowProps) {
  const hasOriginalPrice =
    typeof item.originalPrice === "number" && item.originalPrice > 0;
  const isOnSale = hasOriginalPrice && item.originalPrice > item.unitPrice;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-border/40 bg-[var(--color-surface-elevated)]/60 p-4">
      {/* Thumbnail */}
      {item.thumbnailUrl ? (
        <div className="h-[60px] w-[46px] shrink-0 overflow-hidden rounded-lg border border-border/30">
          <img
            src={item.thumbnailUrl}
            alt={item.productName}
            className="h-full w-full object-cover"
          />
        </div>
      ) : (
        <div className="flex h-[60px] w-[46px] shrink-0 items-center justify-center rounded-lg border border-border/30 bg-[var(--color-surface-elevated-hover)]">
          <span className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-brand-primary)]/30">
            {item.productName.charAt(0)}
          </span>
        </div>
      )}

      {/* Info */}
      <div className="min-w-0 flex-1 space-y-1">
        <p className="font-[family-name:var(--font-display)] text-sm font-semibold leading-tight text-foreground line-clamp-1">
          {item.productName}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          {item.size && (
            <span className="rounded-full border border-border/50 bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-[var(--color-brand-primary)]">
              {item.size}
            </span>
          )}
          {item.color && (
            <span className="rounded-full border border-border/50 bg-[var(--color-brand-primary-subtle)] px-2 py-0.5 text-[9px] uppercase tracking-[0.1em] text-[var(--color-brand-primary)]">
              {item.color}
            </span>
          )}
          <span className="text-[10px] text-muted-foreground/60">
            Qty {item.quantity}
          </span>
        </div>
        {/* Unit price with sale strikethrough */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-[11px] tabular-nums text-muted-foreground">
            {formatPaise(item.unitPrice, currency)} each
          </span>
          {isOnSale && (
            <span className="text-[10px] tabular-nums text-muted-foreground/50 line-through">
              {formatPaise(item.originalPrice, currency)}
            </span>
          )}
        </div>
      </div>

      {/* Line total */}
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold tabular-nums text-foreground">
          {formatPaise(item.lineTotal, currency)}
        </p>
        {isOnSale && (
          <p className="text-[10px] text-[var(--color-state-success)]">on sale</p>
        )}
      </div>
    </div>
  );
}
