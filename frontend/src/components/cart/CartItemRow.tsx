import { motion } from "framer-motion";
import { Link } from "react-router";
import { Trash2 } from "lucide-react";
import type { CartItem } from "@/state/cart.store";
import { QuantityControl } from "./QuantityControl";
import { formatCurrency } from "@/utils/format";
import { STORE_EASE } from "@/utils/motion";

interface CartItemRowProps {
  item: CartItem;
  onRemove: (variantId: string) => void;
  onQuantityChange: (variantId: string, quantity: number) => void;
}

export function CartItemRow({ item, onRemove, onQuantityChange }: CartItemRowProps) {
  const lineTotal = item.unitPrice * item.quantity;
  const isOnSale = item.originalPrice !== undefined && item.originalPrice > item.unitPrice;
  const initial = item.productName.charAt(0).toUpperCase();

  return (
    <motion.div
      layout
      exit={{ opacity: 0, x: -16, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={{ duration: 0.22, ease: STORE_EASE }}
      className="group/row flex gap-4 border-b border-border/30 py-5 last:border-0"
    >
      {/* Clickable area: thumbnail + info */}
      <Link
        to={`/products/${item.productSlug}`}
        className="flex min-w-0 flex-1 gap-4 rounded-xl transition-colors hover:bg-[var(--color-surface-elevated-hover)] -mx-2 px-2 py-1"
      >
        {/* Thumbnail */}
        <div className="relative h-[100px] w-[76px] shrink-0 overflow-hidden rounded-xl border border-border/40 bg-[var(--color-surface-elevated-hover)]">
          {isOnSale && (
            <div className="absolute left-1.5 top-1.5 z-10 rounded-full bg-[var(--color-brand-primary)] px-1.5 py-px text-[8px] font-semibold uppercase tracking-[0.1em] text-white">
              Sale
            </div>
          )}
          {item.imageUrl ? (
            <img
              src={item.imageUrl}
              alt={item.productName}
              className="h-full w-full object-cover transition-transform duration-500 group-hover/row:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-brand-primary)]/30">
                {initial}
              </span>
            </div>
          )}
        </div>

        {/* Product info */}
        <div className="flex min-w-0 flex-1 flex-col justify-center space-y-1.5">
          <h3 className="font-[family-name:var(--font-display)] text-base font-semibold leading-tight text-foreground line-clamp-2">
            {item.productName}
          </h3>

          {/* Variant pills */}
          {(item.size || item.color) && (
            <div className="flex flex-wrap gap-1.5">
              {item.size && (
                <span className="rounded-full border border-border/50 bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[var(--color-brand-primary)]">
                  {item.size}
                </span>
              )}
              {item.color && (
                <span className="rounded-full border border-border/50 bg-[var(--color-brand-primary-subtle)] px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[var(--color-brand-primary)]">
                  {item.color}
                </span>
              )}
            </div>
          )}

          {/* Unit price with optional strikethrough */}
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold tabular-nums text-foreground">
              {formatCurrency(item.unitPrice, item.currency)}
            </span>
            {isOnSale && item.originalPrice !== undefined && (
              <span className="text-xs tabular-nums text-muted-foreground/60 line-through">
                {formatCurrency(item.originalPrice, item.currency)}
              </span>
            )}
            <span className="text-[10px] text-muted-foreground/50">each</span>
          </div>
        </div>
      </Link>

      {/* Right: qty + total + remove */}
      <div className="flex shrink-0 flex-col items-end justify-between py-1">
        {/* Line total */}
        <div className="text-right">
          <p className="text-sm font-semibold tabular-nums text-foreground">
            {formatCurrency(lineTotal, item.currency)}
          </p>
          {isOnSale && item.originalPrice !== undefined && (
            <p className="text-[10px] tabular-nums text-[var(--color-state-success)]">
              Save {formatCurrency((item.originalPrice - item.unitPrice) * item.quantity, item.currency)}
            </p>
          )}
        </div>

        <QuantityControl
          value={item.quantity}
          max={item.maxStock}
          onChange={(qty) => onQuantityChange(item.variantId, qty)}
        />

        <button
          type="button"
          aria-label={`Remove ${item.productName}`}
          onClick={() => onRemove(item.variantId)}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </motion.div>
  );
}
