import { useState } from "react"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { useReconcilePaymentsMutation, useReconcileShipmentsMutation } from "@/hooks/mutations/useAdminMutations"
import type { ReconciliationResult } from "@/types"

export default function OperationsPage() {
  const reconcilePayments = useReconcilePaymentsMutation()
  const reconcileShipments = useReconcileShipmentsMutation()
  const [paymentMinutes, setPaymentMinutes] = useState(15)
  const [shipmentMinutes, setShipmentMinutes] = useState(30)
  const [paymentResult, setPaymentResult] = useState<ReconciliationResult | null>(null)
  const [shipmentResult, setShipmentResult] = useState<ReconciliationResult | null>(null)

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Operations"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Operations" }]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Reconcile Payments
            </h2>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Stale Minutes
              </span>
              <Input
                type="number"
                min={1}
                max={1440}
                value={paymentMinutes}
                onChange={(event) => setPaymentMinutes(Number(event.target.value))}
              />
            </label>
            <Button
              onClick={() =>
                void reconcilePayments
                  .mutateAsync({ staleMinutes: paymentMinutes })
                  .then(setPaymentResult)
              }
              disabled={reconcilePayments.isPending}
            >
              {reconcilePayments.isPending ? "Reconciling..." : "Run Payment Reconciliation"}
            </Button>
            {reconcilePayments.isError && (
              <p className="text-xs text-[color:var(--color-state-error)]">
                Reconciliation failed. Please check backend logs and retry.
              </p>
            )}

            {paymentResult && (
              <>
                <Separator />
                <div className="text-xs text-[color:var(--color-text-secondary)]">
                  Scanned {paymentResult.scanned}, updated {paymentResult.updated}, failed{" "}
                  {paymentResult.failed}.
                </div>
                <div className="max-h-48 space-y-2 overflow-auto rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] p-3 text-xs">
                  {paymentResult.items.map((item, index) => (
                    <div key={`${item.entityId}-${index}`} className="space-y-1">
                      <p className="text-[color:var(--color-text-primary)]">{item.entityId}</p>
                      <p className="text-[color:var(--color-text-secondary)]">
                        {item.action}: {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="space-y-4 p-6">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Reconcile Shipments
            </h2>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Stale Minutes
              </span>
              <Input
                type="number"
                min={1}
                max={1440}
                value={shipmentMinutes}
                onChange={(event) => setShipmentMinutes(Number(event.target.value))}
              />
            </label>
            <Button
              variant="outline"
              onClick={() =>
                void reconcileShipments
                  .mutateAsync({ staleMinutes: shipmentMinutes })
                  .then(setShipmentResult)
              }
              disabled={reconcileShipments.isPending}
            >
              {reconcileShipments.isPending ? "Reconciling..." : "Run Shipment Reconciliation"}
            </Button>
            {reconcileShipments.isError && (
              <p className="text-xs text-[color:var(--color-state-error)]">
                Reconciliation failed. Please check backend logs and retry.
              </p>
            )}

            {shipmentResult && (
              <>
                <Separator />
                <div className="text-xs text-[color:var(--color-text-secondary)]">
                  Scanned {shipmentResult.scanned}, updated {shipmentResult.updated}, failed{" "}
                  {shipmentResult.failed}.
                </div>
                <div className="max-h-48 space-y-2 overflow-auto rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] p-3 text-xs">
                  {shipmentResult.items.map((item, index) => (
                    <div key={`${item.entityId}-${index}`} className="space-y-1">
                      <p className="text-[color:var(--color-text-primary)]">{item.entityId}</p>
                      <p className="text-[color:var(--color-text-secondary)]">
                        {item.action}: {item.message}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
