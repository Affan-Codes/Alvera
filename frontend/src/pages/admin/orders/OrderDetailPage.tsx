import { useMemo } from "react"
import { XCircle } from "lucide-react"
import { useParams } from "react-router"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { ConfirmActionModal } from "@/components/admin/ConfirmActionModal"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useCreateRefundMutation, useForceOrderStatusMutation } from "@/hooks/mutations/useAdminMutations"
import { useAdminOrderQuery } from "@/hooks/queries/useAdminQueries"
import { ORDER_ALLOWED_TRANSITIONS, ORDER_STATUS } from "@/types"
import { formatCurrency, formatDate } from "@/utils/format"

export default function OrderDetailPage() {
  const { orderId } = useParams()
  const { data, isLoading, isError } = useAdminOrderQuery(orderId)
  const forceStatus = useForceOrderStatusMutation()
  const createRefund = useCreateRefundMutation()

  const order = data?.order
  const items = data?.items ?? []
  const payment = data?.payment ?? null
  const shipment = data?.shipment ?? null
  const refund = data?.refund ?? null

  const currentStatus = order?.status as string | undefined

  const allowedTransitions = useMemo(() => {
    if (!currentStatus) return []
    return ORDER_ALLOWED_TRANSITIONS[currentStatus as keyof typeof ORDER_ALLOWED_TRANSITIONS] ?? []
  }, [currentStatus])

  const canCreateRefund = allowedTransitions.some(
    (transition) => transition === ORDER_STATUS.REFUND_INITIATED
  )

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Order Detail"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Orders", href: "/admin/orders" },
            { label: "Order" },
          ]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  if (isLoading || !order) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Order Detail"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Orders", href: "/admin/orders" },
            { label: "Loading..." },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Loading order detail...
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title={`Order ${order.orderNumber ?? ""}`}
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Orders", href: "/admin/orders" },
          { label: order.orderNumber ?? "Order" },
        ]}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Order Number
              </p>
              <p className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                {order.orderNumber}
              </p>
            </div>
            <AdminStatusBadge status={order.status} />
          </div>
          <div className="grid gap-3 text-sm text-[color:var(--color-text-body)] md:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Created
              </p>
              <p>{formatDate(order.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Total
              </p>
              <p>{formatCurrency((order.totalAmount ?? 0) / 100, order.currency)}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Customer
              </p>
              <p>{order.userEmail ?? order.userId}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
            Items
          </h2>
          <div className="mt-4 space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[color:var(--color-border-subtle)] px-3 py-2"
              >
                <div>
                  <p className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                    {item.productName}
                  </p>
                  <p className="text-xs text-[color:var(--color-text-secondary)]">
                    {item.sku} | {item.size} | {item.color}
                  </p>
                </div>
                <div className="text-right text-sm text-[color:var(--color-text-body)]">
                  <p>
                    {item.quantity} × {formatCurrency((item.unitPrice ?? 0) / 100, order.currency)}
                  </p>
                  <p className="text-xs text-[color:var(--color-text-secondary)]">
                    Line total{" "}
                    {formatCurrency((item.lineTotal ?? 0) / 100, order.currency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Payment
            </h2>
            <Separator />
            <p className="text-sm text-[color:var(--color-text-body)]">
              Status: {payment?.status ?? "Not available"}
            </p>
            <p className="text-xs text-[color:var(--color-text-secondary)]">
              Provider Order ID: {payment?.providerOrderId ?? "-"}
            </p>
            <p className="text-xs text-[color:var(--color-text-secondary)]">
              Provider Payment ID: {payment?.providerPaymentId ?? "-"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Shipment
            </h2>
            <Separator />
            <p className="text-sm text-[color:var(--color-text-body)]">
              Status: {shipment?.status ?? "Not available"}
            </p>
            <p className="text-xs text-[color:var(--color-text-secondary)]">
              Tracking: {shipment?.trackingUrl ?? shipment?.awbCode ?? "-"}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="space-y-3 p-6">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Refund
            </h2>
            <Separator />
            {refund ? (
              <>
                <p className="text-sm text-[color:var(--color-text-body)]">
                  Status: {refund.status}
                </p>
                <p className="text-xs text-[color:var(--color-text-secondary)]">
                  Amount: {formatCurrency((refund.amount ?? 0) / 100, order.currency)}
                </p>
              </>
            ) : (
              <p className="text-xs text-[color:var(--color-text-secondary)]">
                No refund initiated.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="space-y-4 p-6">
          <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
            Status Transitions
          </h2>
          <div className="flex flex-wrap gap-2">
            {allowedTransitions.length === 0 ? (
              <span className="text-sm text-[color:var(--color-text-secondary)]">
                No transitions available.
              </span>
            ) : (
              allowedTransitions.map((nextStatus) => (
                <ConfirmActionModal
                  key={nextStatus}
                  title="Confirm Status Change"
                  description={`Move order to ${nextStatus.replaceAll("_", " ")}?`}
                  requireReason
                  confirmLabel={`Set ${nextStatus.replaceAll("_", " ")}`}
                  isDestructive={
                    nextStatus === "CANCELLED" || nextStatus === "REFUND_INITIATED"
                  }
                  onConfirm={async (reason) => {
                    if (!orderId) return
                    await forceStatus.mutateAsync({
                      orderId,
                      payload: { status: nextStatus, reason: reason ?? "" },
                    })
                  }}
                  trigger={<Button variant="outline">{nextStatus.replaceAll("_", " ")}</Button>}
                />
              ))
            )}
          </div>

          {canCreateRefund && (
            <ConfirmActionModal
              title="Create Refund"
              description="Initiate a full refund for this order."
              requireReason
              confirmLabel="Create Refund"
              isDestructive
              onConfirm={async (reason) => {
                if (!orderId) return
                await createRefund.mutateAsync({
                  orderId,
                  payload: { reason: reason ?? "" },
                })
              }}
              trigger={<Button variant="destructive">Create Refund</Button>}
            />
          )}
        </CardContent>
      </Card>
    </div>
  )
}
