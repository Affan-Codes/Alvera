import { useState } from "react"
import { AlertTriangle, Calendar, XCircle } from "lucide-react"
import { Link, useNavigate } from "react-router"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { KpiCard } from "@/components/admin/KpiCard"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useDashboardMetricsQuery } from "@/hooks/queries/useAdminQueries"
import { formatCurrency, formatDate } from "@/utils/format"

type DashboardPeriod = "today" | "weekly" | "monthly" | "30d" | "all" | "custom"

const PERIOD_LABELS: Record<DashboardPeriod, string> = {
  today: "Today",
  weekly: "This Week",
  monthly: "This Month",
  "30d": "Last 30 Days",
  all: "All Time",
  custom: "Custom Range",
}

export default function AdminDashboard() {
  const navigate = useNavigate()
  const [period, setPeriod] = useState<DashboardPeriod>("weekly")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")

  const isCustom = period === "custom"
  const customReady = isCustom ? Boolean(dateFrom && dateTo && dateFrom <= dateTo) : true

  const { data, isLoading, isError } = useDashboardMetricsQuery(
    customReady
      ? {
          period,
          dateFrom: isCustom ? dateFrom : undefined,
          dateTo: isCustom ? dateTo : undefined,
        }
      : undefined
  )

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Dashboard"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Dashboard" }]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  const alertVisible =
    (data?.stuckConfirmedOrdersCount ?? 0) > 0 ||
    (data?.lowStockVariantCount ?? 0) > 0

  const recentOrders = (data?.recentOrders ?? []).map((order) => ({
    ...order,
    id: (order as { id?: string }).id ?? (order as { _id?: string })._id ?? order.orderNumber,
  }))

  const periodLabel = PERIOD_LABELS[period]

  const revenueTrend =
    typeof data?.revenueTrend === "number"
      ? {
          direction: data.revenueTrend >= 0 ? ("up" as const) : ("down" as const),
          pct: Math.abs(data.revenueTrend),
        }
      : undefined

  const columns: ColumnDef<(typeof recentOrders)[number]>[] = [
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
  ]

  const queueItems = [
    {
      label: "Stuck confirmations",
      count: data?.stuckConfirmedOrdersCount ?? 0,
      href: "/admin/orders?status=CONFIRMED",
    },
    {
      label: "Pending payments",
      count: data?.pendingPaymentCount ?? 0,
      href: "/admin/orders?status=PENDING_PAYMENT",
    },
    {
      label: "Stuck refunds",
      count: data?.stuckRefundCount ?? 0,
      href: "/admin/orders?status=REFUND_INITIATED",
    },
    {
      label: "Low stock SKUs",
      count: data?.lowStockVariantCount ?? 0,
      href: "/admin/inventory?lowStockOnly=true",
    },
    {
      label: "Pending reviews",
      count: data?.pendingReviewCount ?? 0,
      href: "/admin/reviews",
    },
  ]

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Dashboard"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Dashboard" }]}
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
            Metrics Period
          </p>
          <Select value={period} onValueChange={(v) => setPeriod(v as DashboardPeriod)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="weekly">This Week</SelectItem>
              <SelectItem value="monthly">This Month</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isCustom && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                From
              </p>
              <Input
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-[160px]"
              />
            </div>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                To
              </p>
              <Input
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-[160px]"
              />
            </div>
            {isCustom && !customReady && (
              <p className="text-xs text-[color:var(--color-state-warning)]">
                <Calendar className="mr-1 inline size-3" />
                Select both dates to load data
              </p>
            )}
          </div>
        )}
      </div>

      {alertVisible && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[color:var(--color-state-warning)] bg-[color:var(--color-state-warning-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <AlertTriangle className="size-4 text-[color:var(--color-state-warning)]" />
          <span>
            Alerts: {data?.stuckConfirmedOrdersCount ?? 0} orders stuck CONFIRMED —{" "}
            {data?.lowStockVariantCount ?? 0} low-stock SKUs
          </span>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-5">
        <KpiCard
          label={`Revenue (${periodLabel})`}
          value={formatCurrency(((data?.revenue ?? 0) / 100) || 0)}
          trend={revenueTrend}
          isLoading={isLoading}
        />
        <KpiCard
          label={`Orders (${periodLabel})`}
          value={data?.ordersInPeriod ?? 0}
          isLoading={isLoading}
        />
        <KpiCard
          label="Awaiting Payment"
          value={data?.pendingPaymentCount ?? 0}
          alertLevel={(data?.pendingPaymentCount ?? 0) > 0 ? "warning" : "ok"}
          isLoading={isLoading}
        />
        <KpiCard
          label="Low Stock"
          value={data?.lowStockVariantCount ?? 0}
          alertLevel={(data?.lowStockVariantCount ?? 0) > 0 ? "warning" : "ok"}
          isLoading={isLoading}
        />
        <KpiCard label="Review Queue" value={data?.pendingReviewCount ?? 0} isLoading={isLoading} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
                Recent Orders
              </h2>
              <Link
                to="/admin/orders"
                className="text-xs text-[color:var(--color-text-secondary)] hover:text-[color:var(--color-text-primary)]"
              >
                View all
              </Link>
            </div>
            <AdminTable
              columns={columns}
              data={recentOrders}
              pagination={{
                page: 1,
                limit: recentOrders.length,
                total: recentOrders.length,
                totalPages: 1,
              }}
              onPageChange={() => {}}
              isLoading={isLoading}
              emptyState={
                <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
                  <span>No recent orders yet.</span>
                </div>
              }
              onRowClick={(row) => {
                if (row.id) navigate(`/admin/orders/${row.id}`)
              }}
            />
          </CardContent>
        </Card>

        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardContent className="p-4">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Operational Queue
            </h2>
            <div className="mt-4 space-y-3">
              {queueItems.map((item) => (
                <Link
                  key={item.label}
                  to={item.href}
                  className="flex items-center justify-between rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-elevated)] px-3 py-2 text-sm text-[color:var(--color-text-body)] transition hover:bg-[color:var(--color-surface-elevated-hover)]"
                >
                  <span>{item.label}</span>
                  <Badge
                    className={
                      item.count > 0
                        ? "bg-[color:var(--color-state-warning)] text-[color:var(--color-text-primary)]"
                        : "bg-[color:var(--color-state-success)] text-[color:var(--color-text-primary-on-brand)]"
                    }
                  >
                    {item.count}
                  </Badge>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
