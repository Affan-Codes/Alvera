import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, XCircle } from "lucide-react"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAdjustInventoryMutation } from "@/hooks/mutations/useAdminMutations"
import { useAdminInventoryQuery } from "@/hooks/queries/useAdminQueries"
import type { AdminInventoryListItem } from "@/types"
import { useDebounce } from "@/hooks/useDebounce"
import { useSearchParams } from "react-router"

export default function InventoryListPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebounce(searchInput, 300)
  const lowStockOnly = searchParams.get("lowStockOnly") === "true"

  function setLowStockOnly(nextValue: boolean) {
    const nextParams = new URLSearchParams(searchParams)
    if (nextValue) {
      nextParams.set("lowStockOnly", "true")
    } else {
      nextParams.delete("lowStockOnly")
    }
    setSearchParams(nextParams, { replace: true })
  }

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, lowStockOnly])
  const { data, isLoading, isError } = useAdminInventoryQuery({
    page,
    limit: 20,
    lowStockOnly: lowStockOnly ? true : undefined,
    search: debouncedSearch || undefined,
  })
  const adjustInventory = useAdjustInventoryMutation()
  const [adjustOpen, setAdjustOpen] = useState(false)
  const [selectedRow, setSelectedRow] = useState<AdminInventoryListItem | null>(null)
  const [delta, setDelta] = useState(0)
  const [reason, setReason] = useState("")
  const [lowStockThreshold, setLowStockThreshold] = useState<number | undefined>(undefined)
  const [adjustError, setAdjustError] = useState<string | null>(null)

  const columns: ColumnDef<AdminInventoryListItem>[] = useMemo(
    () => [
      {
        header: "SKU",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.sku}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">
              {row.productName}
            </span>
          </div>
        ),
      },
      {
        header: "Variant",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.size} | {row.color}
          </span>
        ),
      },
      {
        header: "Stock",
        cell: (row) => (
          <div className="flex items-center gap-2">
            <span className="text-sm text-[color:var(--color-text-body)]">{row.stock}</span>
            {row.stock <= row.lowStockThreshold && (
              <AlertTriangle className="size-4 text-[color:var(--color-state-warning)]" />
            )}
          </div>
        ),
      },
      {
        header: "Threshold",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.lowStockThreshold}
          </span>
        ),
      },
      {
        header: "",
        cell: (row) => (
          <Button
            variant="outline"
            size="sm"
            onClick={(event) => {
              event.stopPropagation()
              setSelectedRow(row)
              setDelta(0)
              setReason("")
              setLowStockThreshold(row.lowStockThreshold)
              setAdjustError(null)
              setAdjustOpen(true)
            }}
          >
            Adjust
          </Button>
        ),
      },
    ],
    []
  )

  const currentStock = selectedRow?.stock ?? 0
  const projectedStock = currentStock + delta

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Inventory"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Inventory" }]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Inventory"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Inventory" }]}
        action={
          <Button
            variant={lowStockOnly ? "default" : "outline"}
            onClick={() => setLowStockOnly(!lowStockOnly)}
          >
            {lowStockOnly ? "Viewing Low Stock" : "Show Low Stock"}
          </Button>
        }
      />

      <AdminTable
        columns={columns}
        data={data?.items ?? []}
        pagination={data?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 }}
        onPageChange={setPage}
        isLoading={isLoading}
        searchProps={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: "Search by SKU or product name",
        }}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No inventory records found.</span>
          </div>
        }
      />

      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Inventory</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 text-sm text-[color:var(--color-text-secondary)]">
            <p>
              {selectedRow?.sku} - {selectedRow?.productName}
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Delta
                </span>
                <Input
                  type="number"
                  value={delta}
                  onChange={(event) => setDelta(Number(event.target.value))}
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Low Stock Threshold
                </span>
                <Input
                  type="number"
                  value={lowStockThreshold ?? 0}
                  onChange={(event) => setLowStockThreshold(Number(event.target.value))}
                />
              </label>
            </div>
            <div className="rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] px-3 py-2 text-xs">
              Current stock: {currentStock} | New stock: {projectedStock}
            </div>
            <label className="space-y-1">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Reason
              </span>
              <Textarea
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Provide a reason (min 10 characters)"
              />
            </label>
            <p className="text-xs text-[color:var(--color-text-tertiary)]">
              {reason.trim().length}/10 characters
            </p>
            {projectedStock < 0 && (
              <p className="text-xs text-[color:var(--color-state-error)]">
                Stock cannot go below zero.
              </p>
            )}
            {adjustError && (
              <p className="text-xs text-[color:var(--color-state-error)]">{adjustError}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!selectedRow) return
                setAdjustError(null)
                try {
                  await adjustInventory.mutateAsync({
                    variantId: selectedRow.variantId,
                    payload: {
                      delta,
                      reason,
                      lowStockThreshold,
                    },
                  })
                  setAdjustOpen(false)
                } catch (err) {
                  setAdjustError(
                    err instanceof Error ? err.message : "Adjustment failed"
                  )
                }
              }}
              disabled={reason.trim().length < 10 || projectedStock < 0}
            >
              Save Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
