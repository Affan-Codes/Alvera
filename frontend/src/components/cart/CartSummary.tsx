import { useNavigate, Link } from "react-router";
import { ArrowRight, Truck } from "lucide-react";
import { motion } from "framer-motion";
import type { CartItem } from "@/state/cart.store";
import { formatCurrency } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ROUTES } from "@/utils/constants";
import { STORE_EASE } from "@/utils/motion";
import { useCheckoutConfigQuery } from "@/hooks/queries/useConfigQueries";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";

interface CartSummaryProps {
  items: CartItem[];
  checkoutDisabled?: boolean;
  checkoutHelperText?: string | null;
}

export function CartSummary({
  items,
  checkoutDisabled = false,
  checkoutHelperText = null,
}: CartSummaryProps) {
  const navigate = useNavigate();
  const { data: checkoutConfig, isLoading: isConfigLoading } = useCheckoutConfigQuery();

  if (isConfigLoading || !checkoutConfig) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1, ease: STORE_EASE }}
        className="h-full"
      >
        <div className="rounded-[1.6rem] border border-border/50 bg-card/80 backdrop-blur [box-shadow:var(--shadow-md)] overflow-hidden">
          <div className="p-6">
            <LoadingSpinner label="Loading checkout rates..." />
          </div>
        </div>
      </motion.div>
    );
  }

  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const freeShippingThreshold = checkoutConfig.freeShippingThresholdRupees;
  const flatShippingFee = checkoutConfig.flatShippingFeeRupees;
  const shippingFee = subtotal >= freeShippingThreshold ? 0 : flatShippingFee;
  const taxRate = checkoutConfig.taxRate;
  const estimatedTax = Math.round(subtotal * taxRate);
  const estimatedTotal = subtotal + estimatedTax + shippingFee;
  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const currency = items[0]?.currency ?? "INR";

  const shippingProgress =
    freeShippingThreshold > 0
      ? Math.min((subtotal / freeShippingThreshold) * 100, 100)
      : 100;
  const amountToFreeShipping = Math.max(freeShippingThreshold - subtotal, 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1, ease: STORE_EASE }}
      className="h-full"
    >
      <div className="rounded-[1.6rem] border border-border/50 bg-card/80 backdrop-blur [box-shadow:var(--shadow-md)] overflow-hidden">
        {/* Shipping progress banner */}
        <div className="border-b border-border/30 bg-[var(--color-surface-canvas-subtle)] px-6 py-4">
          <div className="mb-3 flex items-center gap-2.5">
            <Truck className="h-3.5 w-3.5 shrink-0 text-[var(--color-brand-primary)]" />
            {shippingFee === 0 ? (
              <p className="text-[11px] font-medium text-[var(--color-state-success)]">
                You've unlocked free delivery!
              </p>
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Add{" "}
                <span className="font-semibold text-foreground">
                  {formatCurrency(amountToFreeShipping, currency)}
                </span>{" "}
                more for free delivery
              </p>
            )}
          </div>
          {/* Progress bar */}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/40">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${shippingProgress}%` }}
              transition={{ duration: 0.6, ease: STORE_EASE }}
              className="h-full rounded-full"
              style={{
                background:
                  shippingFee === 0
                    ? "var(--color-state-success)"
                    : "var(--color-brand-primary)",
              }}
            />
          </div>
        </div>

        <div className="space-y-5 p-6">
          {/* Header */}
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-foreground">
              Order Summary
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {totalItems} {totalItems === 1 ? "item" : "items"}
            </p>
          </div>

          <Separator className="opacity-50" />

          {/* Per-item breakdown */}
          <div className="space-y-2.5">
            {items.map((item) => (
              <div key={item.variantId} className="flex items-center justify-between gap-3 text-sm">
                <span className="line-clamp-1 flex-1 text-muted-foreground">
                  {item.productName}
                  {item.quantity > 1 && (
                    <span className="ml-1 text-[11px] text-muted-foreground/60">
                      {"\u00d7"}
                      {item.quantity}
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums text-foreground">
                  {formatCurrency(item.unitPrice * item.quantity, item.currency)}
                </span>
              </div>
            ))}
          </div>

          <Separator className="opacity-50" />

          {/* Totals */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="tabular-nums">{formatCurrency(subtotal, currency)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                GST ({Math.round(taxRate * 100)}%)
              </span>
              <span className="tabular-nums">{formatCurrency(estimatedTax, currency)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Shipping</span>
              {shippingFee === 0 ? (
                <span className="font-medium text-[var(--color-state-success)]">Free</span>
              ) : (
                <span className="tabular-nums">{formatCurrency(shippingFee, currency)}</span>
              )}
            </div>
          </div>

          <Separator className="opacity-50" />

          {/* Estimated total */}
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-foreground">Estimated Total</span>
            <span className="font-[family-name:var(--font-display)] text-2xl font-semibold tabular-nums text-foreground">
              {formatCurrency(estimatedTotal, currency)}
            </span>
          </div>

          {/* Disclaimer */}
          <p className="text-center text-[10px] uppercase tracking-[0.1em] text-muted-foreground/60">
            Final price confirmed at checkout
          </p>

          {/* CTA */}
          <Button
            className="h-12 w-full rounded-full text-[11px] font-medium uppercase tracking-[0.18em]"
            disabled={checkoutDisabled}
            onClick={() => navigate(ROUTES.checkout)}
          >
            Proceed to Checkout
            <ArrowRight className="ml-2 h-3.5 w-3.5" />
          </Button>

          {checkoutHelperText ? (
            <p className="text-center text-xs text-muted-foreground">{checkoutHelperText}</p>
          ) : null}

          {/* Continue shopping */}
          <Link
            to={ROUTES.home}
            className="block text-center text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            {"\u2190 Continue Shopping"}
          </Link>
        </div>
      </div>
    </motion.div>
  );
}
