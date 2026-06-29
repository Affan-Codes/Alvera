import { useEffect, useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router"
import { XCircle } from "lucide-react"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { FilterBar } from "@/components/admin/FilterBar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAdminOrdersQuery } from "@/hooks/queries/useAdminQueries"
import { useDebounce } from "@/hooks/useDebounce"
import { formatCurrency, formatDate } from "@/utils/format"
import { ORDER_STATUS, type AdminOrderSummary } from "@/types"

const STATUS_OPTIONS = Object.values(ORDER_STATUS)

export default function OrderListPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const page = Number(searchParams.get("page") ?? 1)
  const status = searchParams.get("status") ?? "ALL"
  const dateFrom = searchParams.get("dateFrom") ?? ""
  const dateTo = searchParams.get("dateTo") ?? ""
  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "")
  const debouncedSearch = useDebounce(searchInput, 300)

  useEffect(() => {
    const params = new URLSearchParams(searchParams)
    if (debouncedSearch) {
      params.set("search", debouncedSearch)
    } else {
      params.delete("search")
    }
    params.set("page", "1")
    setSearchParams(params)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const { data, isLoading, isError } = useAdminOrdersQuery({
    page,
    limit: 20,
    status: status === "ALL" ? undefined : status,
    search: debouncedSearch || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })

  const columns: ColumnDef<AdminOrderSummary>[] = useMemo(
    () => [
      {
        header: "Order",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.orderNumber}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">
              {row.userEmail ?? row.userId}
            </span>
          </div>
        ),
      },
      {
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.status} />,
      },
      {
        header: "Total",
        cell: (row) => (
          <span className="text-sm text-[color:var(--color-text-body)]">
            {formatCurrency((row.totalAmount ?? 0) / 100, row.currency)}
          </span>
        ),
      },
      {
        header: "Created",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {formatDate(row.createdAt)}
          </span>
        ),
      },
    ],
    []
  )

  function updateParam(key: string, value?: string) {
    const params = new URLSearchParams(searchParams)
    if (value && value.length > 0) {
      params.set(key, value)
    } else {
      params.delete(key)
    }
    params.set("page", "1")
    setSearchParams(params)
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Orders"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Orders" }]}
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
        title="Orders"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Orders" }]}
      />

      <AdminTable
        columns={columns}
        data={data?.items ?? []}
        pagination={data?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 }}
        onPageChange={(nextPage) => {
          const params = new URLSearchParams(searchParams)
          params.set("page", String(nextPage))
          setSearchParams(params)
        }}
        isLoading={isLoading}
        searchProps={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: "Search by order number, email, phone, or user id",
        }}
        filterPanel={
          <FilterBar>
            <Select value={status} onValueChange={(value) => updateParam("status", value)}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                {STATUS_OPTIONS.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              type="date"
              value={dateFrom}
              onChange={(event) => updateParam("dateFrom", event.target.value)}
              className="w-[160px]"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(event) => updateParam("dateTo", event.target.value)}
              className="w-[160px]"
            />
            <Button
              variant="ghost"
              onClick={() => {
                setSearchInput("")
                setSearchParams(new URLSearchParams())
              }}
            >
              Reset
            </Button>
          </FilterBar>
        }
        onRowClick={(row) => navigate(`/admin/orders/${row.id}`)}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No orders found.</span>
          </div>
        }
      />
    </div>
  )
}
