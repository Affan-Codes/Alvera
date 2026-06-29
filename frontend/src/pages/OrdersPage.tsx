import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useCancelOrderMutation,
  useRequestReturnMutation,
} from '@/hooks/mutations/useCheckoutMutations';
import {
  useMyOrdersQuery,
  useOrderDetailQuery,
  useShipmentQuery,
  useOrderTimelineQuery,
} from '@/hooks/queries/useOrderQueries';
import { PageSkeleton } from '@/components/common/PageSkeleton';
import { OrderStatusBadge } from '@/components/common/OrderStatusBadge';
import { SectionLabel } from '@/components/common/SectionLabel';
import { OrderDetailPanel } from '@/components/orders/OrderDetailPanel';
import { OrderJournalCard } from '@/components/orders/OrderJournalCard';
import { OrderCancelConfirm } from '@/components/orders/OrderCancelConfirm';
import { OrderReturnConfirm } from '@/components/orders/OrderReturnConfirm';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { usePageMeta } from '@/hooks/usePageMeta';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { glassPanelClass } from '@/utils/styles';
import { STORE_EASE, staggerContainer } from '@/utils/motion';
import { ROUTES } from '@/utils/constants';
import type { OrderStatus } from '@/types/enums';
import { cn } from '@/lib/utils';

export default function OrdersPage() {
  usePageMeta('Orders');

  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get('page') ?? '1') || 1);

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<{ id: string; number: string } | null>(null);
  const cancelMutation = useCancelOrderMutation();

  const [returnTarget, setReturnTarget] = useState<{ id: string; number: string } | null>(null);
  const returnMutation = useRequestReturnMutation();

  const setPage = (nextPage: number) => {
    setSelectedOrderId(null);
    setSheetOpen(false);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('page', String(nextPage));
      return next;
    });
  };

  const { data: ordersResponse, isLoading, isError } = useMyOrdersQuery(page);

  const isMobile = useMediaQuery('(max-width: 1023px)');

  const orders = ordersResponse?.orders ?? [];
  const total = ordersResponse?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 20));
  const selectedOrder = orders.find((o) => o._id === selectedOrderId) ?? null;

  const { data: detail, isLoading: isDetailLoading } = useOrderDetailQuery(
    selectedOrder?._id ?? null
  );
  const { data: shipment } = useShipmentQuery(selectedOrder?._id ?? null);
  const { data: timeline, isLoading: isTimelineLoading } = useOrderTimelineQuery(
    selectedOrder?._id ?? null
  );

  function handleSelectOrder(id: string) {
    setSelectedOrderId(id);
    if (isMobile) setSheetOpen(true);
  }

  function handleCancelRequest(orderId: string, orderNumber: string) {
    setCancelTarget({ id: orderId, number: orderNumber });
  }

  async function handleCancelConfirm() {
    if (!cancelTarget) return;
    try {
      await cancelMutation.mutateAsync(cancelTarget.id);
    } finally {
      setCancelTarget(null);
      if (selectedOrderId === cancelTarget.id) setSelectedOrderId(null);
    }
  }

  function handleReturnRequest(orderId: string, orderNumber: string) {
    setReturnTarget({ id: orderId, number: orderNumber });
  }

  async function handleReturnConfirm() {
    if (!returnTarget) return;
    try {
      await returnMutation.mutateAsync(returnTarget.id);
    } finally {
      setReturnTarget(null);
    }
  }

  if (isLoading) {
    return <PageSkeleton variant="orders" />;
  }

  if (isError) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: STORE_EASE }}
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
      >
        {/* Hero header - same as loaded state */}
        <div className="relative mb-8 overflow-hidden border-b border-border/30 pb-8">
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `
                radial-gradient(ellipse at 10% 60%, var(--color-auth-orb-brand), transparent 55%),
                radial-gradient(ellipse at 90% 20%, var(--color-auth-orb-accent), transparent 50%)
              `,
            }}
          />
          <div className="pointer-events-none absolute left-0 top-0 h-full w-px bg-gradient-to-b from-transparent via-[var(--color-brand-primary)]/20 to-transparent" />
          <div className="relative">
            <SectionLabel accent>Your Account</SectionLabel>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-5xl font-semibold leading-[0.88] text-foreground sm:text-6xl lg:text-7xl">
              My Orders
            </h1>
          </div>
        </div>

        {/* Error card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: STORE_EASE, delay: 0.1 }}
          className="relative overflow-hidden rounded-[2rem] border border-[var(--color-state-error)]/20 bg-card/60 px-8 py-20 text-center backdrop-blur"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 0%, var(--color-state-error-subtle), transparent 55%)',
            }}
          />
          <div className="relative">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[var(--color-state-error)]/20 bg-[var(--color-state-error-subtle)]">
              <RefreshCw className="h-5 w-5 text-[var(--color-state-error)]" />
            </div>
            <p className="font-[family-name:var(--font-display)] text-3xl font-semibold text-foreground">
              Something went wrong
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              We couldn&apos;t reach the server. Your orders are safe.
            </p>
            <div className="mt-6 inline-flex">
              <Button
                onClick={() => window.location.reload()}
                variant="outline"
                className="gap-2 rounded-full px-8 text-[11px] uppercase tracking-[0.2em]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Try again
              </Button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  const isCancelling =
    cancelMutation.isPending && cancelTarget?.id === detail?.order._id;
  const isReturning = returnMutation.isPending && returnTarget?.id === detail?.order._id;

  const detailPanelProps = {
    hasSelection: Boolean(selectedOrder),
    detail,
    isDetailLoading,
    shipment: shipment ?? null,
    timeline,
    isTimelineLoading,
    onCancel: handleCancelRequest,
    onReturn: handleReturnRequest,
    isCancelling,
    isCancelDisabled: cancelMutation.isPending,
    isReturning,
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: STORE_EASE }}
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8"
      >
        {/* Hero header */}
        <div className="relative mb-8 overflow-hidden border-b border-border/30 pb-8">
          {/* Atmospheric orbs */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `
                radial-gradient(ellipse at 10% 60%, var(--color-auth-orb-brand), transparent 55%),
                radial-gradient(ellipse at 90% 20%, var(--color-auth-orb-accent), transparent 50%)
              `,
            }}
          />
          <div className="pointer-events-none absolute left-0 top-0 h-full w-px bg-gradient-to-b from-transparent via-[var(--color-brand-primary)]/20 to-transparent" />
          <div className="relative">
            <SectionLabel accent>Your Account</SectionLabel>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-5xl font-semibold leading-[0.88] text-foreground sm:text-6xl lg:text-7xl">
              My Orders
            </h1>
            <div className="mt-4 flex items-center gap-4">
              <div className="h-px w-8 bg-gradient-to-r from-[var(--color-brand-primary)]/50 to-transparent" />
              <p className="font-[family-name:var(--font-display)] text-base italic text-muted-foreground/60">
                {total} {total === 1 ? 'piece ordered' : 'pieces ordered'} - your style record
              </p>
            </div>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {orders.length === 0 ? (
            <motion.div
              key="orders-empty"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.6, ease: STORE_EASE }}
              className="relative overflow-hidden rounded-[2rem] border border-border/40 bg-card/60 px-8 py-20 text-center backdrop-blur"
            >
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 0%, var(--color-auth-orb-brand), transparent 55%)',
                }}
              />
              <div className="relative">
                <p className="font-[family-name:var(--font-display)] text-7xl font-semibold text-[var(--color-brand-primary)]/10">
                  {'\u2726'}
                </p>
                <p className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold text-foreground">
                  Your journal is empty
                </p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Every piece you order becomes part of your style record.
                </p>
                <div className="mt-6 inline-flex">
                  <Button asChild className="rounded-full px-8 text-[11px] uppercase tracking-[0.2em]">
                    <Link to={ROUTES.home}>{'Explore the Collection ->'}</Link>
                  </Button>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="orders-grid"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35, ease: STORE_EASE }}
              className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start"
            >
              {/* Left column - no outer panel, cards stand alone */}
              <div className="space-y-3">
                {/* Pagination header */}
                <div className="flex items-center justify-between px-1 pb-1">
                  <SectionLabel>
                    {total} {total === 1 ? 'order' : 'orders'}
                  </SectionLabel>
                  <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground/60">
                    {page} / {totalPages}
                  </span>
                </div>

                {/* Order cards */}
                <motion.div
                  variants={staggerContainer}
                  initial="hidden"
                  animate="visible"
                  className="space-y-3"
                >
                  {orders.map((order) => (
                    <OrderJournalCard
                      key={order._id}
                      order={order}
                      isSelected={selectedOrderId === order._id}
                      onClick={() => handleSelectOrder(order._id)}
                    />
                  ))}
                </motion.div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-4 pt-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full border border-border/40"
                      disabled={page === 1}
                      aria-label="Previous page"
                      onClick={() => setPage(Math.max(1, page - 1))}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <span className="font-[family-name:var(--font-display)] text-base text-muted-foreground">
                      {page} <span className="text-border">/ </span>
                      {totalPages}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 rounded-full border border-border/40"
                      disabled={page >= totalPages || orders.length < 20}
                      aria-label="Next page"
                      onClick={() => setPage(page + 1)}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Right panel - sticky detail */}
              <div className="hidden lg:sticky lg:top-[var(--header-height)] lg:block">
                <div
                  className={cn(
                    glassPanelClass,
                    'overflow-hidden',
                    'max-h-[calc(100vh-var(--header-height)-2rem)]',
                    'flex flex-col'
                  )}
                >
                  {/* Panel header */}
                  <div className="shrink-0 border-b border-border/30 px-6 py-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold text-foreground">
                        {detail ? detail.order.orderNumber : 'Order Detail'}
                      </h2>
                      {detail && <OrderStatusBadge status={detail.order.status as OrderStatus} />}
                    </div>
                  </div>

                  {/* Scrollable content */}
                  <div className="scrollbar-none flex-1 overflow-y-auto p-6">
                    <OrderDetailPanel {...detailPanelProps} />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[92vh] rounded-t-[2rem] flex flex-col p-0"
        >
          {/* Sheet handle */}
          <div className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-border/60" />

          {/* Sheet header */}
          <SheetHeader className="shrink-0 border-b border-border/30 px-6 pb-4 pt-3">
            <div className="flex items-center justify-between">
              <SheetTitle className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {detail ? detail.order.orderNumber : 'Order Detail'}
              </SheetTitle>
              {detail && (
                <OrderStatusBadge status={detail.order.status as OrderStatus} />
              )}
            </div>
          </SheetHeader>

          {/* Scrollable content */}
          <div className="flex-1 overflow-y-auto px-6 py-6 scrollbar-none">
            <OrderDetailPanel {...detailPanelProps} />
          </div>

          {/* Bottom close affordance */}
          <div className="shrink-0 border-t border-border/20 px-6 py-4">
            <Button
              variant="outline"
              className="w-full rounded-full text-[11px] uppercase tracking-[0.14em]"
              onClick={() => setSheetOpen(false)}
            >
              Close
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {cancelTarget && (
        <OrderCancelConfirm
          open={Boolean(cancelTarget)}
          orderNumber={cancelTarget.number}
          onConfirm={() => void handleCancelConfirm()}
          onCancel={() => setCancelTarget(null)}
        />
      )}

      {returnTarget && (
        <OrderReturnConfirm
          open={Boolean(returnTarget)}
          orderNumber={returnTarget.number}
          onConfirm={() => void handleReturnConfirm()}
          onCancel={() => setReturnTarget(null)}
        />
      )}
    </>
  );
}


