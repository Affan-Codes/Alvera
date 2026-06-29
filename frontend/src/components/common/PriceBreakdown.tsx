import { formatPaise } from "@/utils/format";
import { Separator } from "@/components/ui/separator";
import { Tag } from "lucide-react";

interface PriceBreakdownProps {
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  currency: string;
  taxRate?: number;
  couponCode?: string | null;
  couponDiscountAmount?: number;
}

export function PriceBreakdown({
  subtotal,
  taxAmount,
  shippingAmount,
  totalAmount,
  currency,
  taxRate,
  couponCode,
  couponDiscountAmount,
}: PriceBreakdownProps) {
  const taxLabel =
    taxRate !== undefined ? `GST (${Math.round(taxRate * 100)}%)` : "Tax";
  const showDiscount =
    couponCode && couponDiscountAmount !== undefined && couponDiscountAmount > 0;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">Subtotal</span>
        <span className="tabular-nums">{formatPaise(subtotal, currency)}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">{taxLabel}</span>
        <span className="tabular-nums">{formatPaise(taxAmount, currency)}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground">Shipping</span>
        {shippingAmount === 0 ? (
          <span className="font-medium text-[var(--color-state-success)]">Free</span>
        ) : (
          <span className="tabular-nums">{formatPaise(shippingAmount, currency)}</span>
        )}
      </div>
      {showDiscount && couponDiscountAmount !== undefined && (
        <div className="flex items-center justify-between text-[var(--color-state-success)]">
          <span className="flex items-center gap-1.5">
            <Tag className="h-3 w-3" />
            <span>{couponCode}</span>
          </span>
          <span className="tabular-nums">-{formatPaise(couponDiscountAmount, currency)}</span>
        </div>
      )}
      <Separator />
      <div className="flex items-center justify-between text-base font-semibold">
        <span>Total</span>
        <span className="tabular-nums">{formatPaise(totalAmount, currency)}</span>
      </div>
    </div>
  );
}
