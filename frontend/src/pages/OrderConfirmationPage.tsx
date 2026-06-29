import { Link, useSearchParams } from "react-router";
import { motion } from "framer-motion";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { useOrderDetailQuery } from "@/hooks/queries/useOrderQueries";
import { OrderItemRow } from "@/components/common/OrderItemRow";
import { PriceBreakdown } from "@/components/common/PriceBreakdown";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { usePageMeta } from "@/hooks/usePageMeta";
import { formatDate } from "@/utils/format";
import { ROUTES } from "@/utils/constants";
import { STORE_EASE, staggerContainer, staggerItem } from "@/utils/motion";
import { glassPanelClass } from "@/utils/styles";
import { cn } from "@/lib/utils";

export default function OrderConfirmationPage() {
  usePageMeta("Order Confirmed");
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");
  const { data: detail, isPending } = useOrderDetailQuery(orderId);

  if (!orderId) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          Order not found.{" "}
          <Link
            to={ROUTES.orders}
            className="text-[var(--color-brand-primary)] underline underline-offset-2"
          >
            View your orders
          </Link>
        </p>
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <LoadingSpinner label="Loading order details..." />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          Order not found.{" "}
          <Link
            to={ROUTES.orders}
            className="text-[var(--color-brand-primary)] underline underline-offset-2"
          >
            View your orders
          </Link>
        </p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: STORE_EASE }}
      className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8"
    >
      {/* Success header */}
      <div className="relative overflow-hidden rounded-[1.8rem] border border-[var(--color-state-success)]/30 bg-[var(--color-state-success)]/8 p-8 text-center mb-6">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse at 50% 0%, var(--color-state-success)/0.06, transparent 70%)",
          }}
        />
        <motion.div
          initial={{ scale: 0.5, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.1, ease: STORE_EASE }}
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-state-success)]/15"
        >
          <CheckCircle2 className="h-8 w-8 text-[var(--color-state-success)]" />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25, ease: STORE_EASE }}
        >
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-foreground">
            Order Confirmed
          </h1>
          {detail && (
            <p className="mt-2 text-sm text-muted-foreground">
              {detail.order.orderNumber} - {formatDate(detail.order.createdAt)}
            </p>
          )}
          <p className="mt-3 text-sm text-muted-foreground">
            We'll send you updates as your order is prepared and shipped.
          </p>
        </motion.div>
      </div>

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className={cn(glassPanelClass, "overflow-hidden")}
      >
        {/* Items */}
        <div className="p-6 space-y-3">
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-3">
            What you ordered
          </p>
          {detail.items.map((item) => (
            <motion.div key={item._id} variants={staggerItem}>
              <OrderItemRow item={item} currency={detail.order.currency} />
            </motion.div>
          ))}
        </div>

        <Separator className="opacity-30" />

        {/* Price summary */}
        <div className="p-6">
          <PriceBreakdown
            subtotal={detail.order.subtotal}
            taxAmount={detail.order.taxAmount}
            shippingAmount={detail.order.shippingAmount}
            totalAmount={detail.order.totalAmount}
            currency={detail.order.currency}
            couponCode={detail.order.couponCode}
            couponDiscountAmount={detail.order.couponDiscountAmount}
          />
        </div>

        <Separator className="opacity-30" />

        {/* Delivery address */}
        <div className="p-6 space-y-1">
          <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-2">
            Delivering to
          </p>
          <p className="text-sm font-semibold">{detail.order.shippingFullName}</p>
          <p className="text-xs text-muted-foreground">{detail.order.shippingLine1}</p>
          {detail.order.shippingLine2 && (
            <p className="text-xs text-muted-foreground">{detail.order.shippingLine2}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {detail.order.shippingCity}, {detail.order.shippingState}{" "}
            {detail.order.shippingPincode}
          </p>
        </div>
      </motion.div>

      {/* CTAs */}
      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Button
          asChild
          className="rounded-full text-[11px] font-medium uppercase tracking-[0.14em]"
        >
          <Link to={ROUTES.orders}>
            View All Orders <ArrowRight className="ml-2 h-3.5 w-3.5" />
          </Link>
        </Button>
        <Button
          asChild
          variant="outline"
          className="rounded-full text-[11px] uppercase tracking-[0.12em]"
        >
          <Link to={ROUTES.home}>Continue Shopping</Link>
        </Button>
      </div>
    </motion.div>
  );
}
