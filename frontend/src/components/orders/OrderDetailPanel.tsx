import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Package } from 'lucide-react';
import { formatDate } from '@/utils/format';
import { OrderItemRow } from '@/components/common/OrderItemRow';
import { PriceBreakdown } from '@/components/common/PriceBreakdown';
import { OrderTimeline } from '@/components/orders/OrderTimeline';
import { Button } from '@/components/ui/button';
import { SectionLabel } from '@/components/common/SectionLabel';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { canCustomerCancel, canCustomerReturn } from '@/utils/order-policy';
import { fadeUp } from '@/utils/motion';
import type { OrderDetailResponse, Shipment, OrderTimelineEntry } from '@/types';
import type { OrderStatus } from '@/types/enums';

function BrandRule() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-px flex-1 bg-border/30" />
      <span className="font-[family-name:var(--font-display)] text-[10px] text-[var(--color-brand-primary)]/25">
        {'\u2726'}
      </span>
      <div className="h-px flex-1 bg-border/30" />
    </div>
  );
}

interface OrderDetailPanelProps {
  hasSelection: boolean;
  detail: OrderDetailResponse | undefined;
  isDetailLoading: boolean;
  shipment: Shipment | null | undefined;
  timeline: OrderTimelineEntry[] | undefined;
  isTimelineLoading: boolean;
  onCancel: (orderId: string, orderNumber: string) => void;
  onReturn: (orderId: string, orderNumber: string) => void;
  isCancelling: boolean;
  isCancelDisabled: boolean;
  isReturning: boolean;
}

export function OrderDetailPanel({
  hasSelection,
  detail,
  isDetailLoading,
  shipment,
  timeline,
  isTimelineLoading,
  onCancel,
  onReturn,
  isCancelling,
  isCancelDisabled,
  isReturning,
}: OrderDetailPanelProps) {
  if (!hasSelection) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-border/60 bg-card/80 text-muted-foreground/30">
          <Package className="h-6 w-6" />
        </div>
        <p className="text-sm text-muted-foreground">Select an order to view details</p>
      </div>
    );
  }

  if (isDetailLoading) {
    return <LoadingSpinner label="Loading order..." />;
  }

  if (!detail) {
    return (
      <div className="rounded-xl border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">
        Unable to fetch order details.
      </div>
    );
  }

  return (
    <motion.div
      key={detail.order._id}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
      className="space-y-8"
    >
      {/* Order identity */}
      <div className="space-y-1">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/60">
          Order Record
        </p>
        <p className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">
          {detail.order.orderNumber}
        </p>
        <p className="text-xs text-muted-foreground">{formatDate(detail.order.createdAt)}</p>
        {detail.order.paymentStatus && (
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border/40 bg-card/60 px-2.5 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted-foreground/70">
            <span className="h-1 w-1 rounded-full bg-current opacity-50" />
            Payment {detail.order.paymentStatus.replaceAll('_', ' ')}
          </p>
        )}
      </div>

      <BrandRule />

      {/* Items */}
      <div className="space-y-3">
        <SectionLabel>What you ordered</SectionLabel>
        <div className="space-y-2">
          {detail.items.map((item) => (
            <OrderItemRow key={item._id} item={item} currency={detail.order.currency} />
          ))}
        </div>
      </div>

      <BrandRule />

      {/* Price breakdown */}
      <div className="space-y-3">
        <SectionLabel>Price Breakdown</SectionLabel>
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

      <BrandRule />

      {/* Delivery address */}
      <div className="space-y-3">
        <SectionLabel>Delivering to</SectionLabel>
        <div className="rounded-xl border border-border/30 bg-[var(--color-surface-elevated)]/50 p-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary)]/10">
              <MapPin className="h-3.5 w-3.5 text-[var(--color-brand-primary)]" />
            </div>
            <div className="min-w-0 space-y-0.5 text-sm">
              <p className="font-semibold text-foreground">{detail.order.shippingFullName}</p>
              <p className="text-muted-foreground">{detail.order.shippingLine1}</p>
              {detail.order.shippingLine2 && (
                <p className="text-muted-foreground">{detail.order.shippingLine2}</p>
              )}
              <p className="text-muted-foreground">
                {detail.order.shippingCity}, {detail.order.shippingState}
                {' - '}
                {detail.order.shippingPincode}
              </p>
              <p className="text-xs text-muted-foreground/50">{detail.order.shippingPhone}</p>
            </div>
          </div>
        </div>
      </div>

      <BrandRule />

      {/* Shipment */}
      <div className="space-y-3">
        <SectionLabel>Shipment</SectionLabel>
        {shipment ? (
          <div className="space-y-3 rounded-xl border border-border/30 bg-[var(--color-surface-elevated)]/50 p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Status</span>
              <span className="font-medium text-foreground">
                {shipment.status.replaceAll('_', ' ')}
              </span>
            </div>
            {shipment.awbCode && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">AWB</span>
                <code className="select-all rounded-md border border-border/40 bg-[var(--color-surface-canvas)] px-2.5 py-1 font-mono text-[11px] text-foreground/80">
                  {shipment.awbCode}
                </code>
              </div>
            )}
            {shipment.trackingUrl && (
              <a
                href={shipment.trackingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--color-brand-primary)]/30 bg-[var(--color-brand-primary)]/5 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--color-brand-primary)] transition-colors hover:bg-[var(--color-brand-primary)]/10"
              >
                {'Track your order ->'}
              </a>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-border/20 bg-[var(--color-surface-elevated)]/30 px-4 py-3">
            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/30" />
            <p className="text-sm text-muted-foreground/70">Not yet dispatched</p>
          </div>
        )}
      </div>

      <BrandRule />

      {/* Order history timeline */}
      <div className="space-y-3">
        <SectionLabel>Order History</SectionLabel>
        <OrderTimeline entries={timeline ?? []} isLoading={isTimelineLoading} />
      </div>

      {/* Actions */}
      <AnimatePresence>
        {(canCustomerCancel(detail.order.status as OrderStatus) ||
          canCustomerReturn(detail.order.status as OrderStatus)) && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            className="flex flex-wrap gap-2 border-t border-border/20 pt-6"
          >
            {canCustomerCancel(detail.order.status as OrderStatus) && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full border-border/50 text-[11px] uppercase tracking-[0.12em] hover:border-[var(--color-state-error)]/40 hover:bg-[var(--color-state-error-subtle)] hover:text-[var(--color-state-error)]"
                disabled={isCancelDisabled}
                onClick={() => onCancel(detail.order._id, detail.order.orderNumber)}
              >
                {isCancelling ? 'Cancelling...' : 'Cancel Order'}
              </Button>
            )}
            {canCustomerReturn(detail.order.status as OrderStatus) && (
              <Button
                variant="outline"
                size="sm"
                className="rounded-full text-[11px] uppercase tracking-[0.12em]"
                disabled={isReturning}
                onClick={() => onReturn(detail.order._id, detail.order.orderNumber)}
              >
                {isReturning ? 'Submitting...' : 'Request Return'}
              </Button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

