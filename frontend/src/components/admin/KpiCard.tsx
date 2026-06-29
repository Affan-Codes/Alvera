import { AlertTriangle, XCircle } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

interface KpiCardProps {
  label: string
  value: string | number
  unit?: string
  trend?: { direction: "up" | "down"; pct: number }
  alertLevel?: "ok" | "warning" | "critical"
  isLoading?: boolean
}

export function KpiCard({
  label,
  value,
  unit,
  trend,
  alertLevel = "ok",
  isLoading = false,
}: KpiCardProps) {
  const alertStyles =
    alertLevel === "warning"
      ? "border-[color:var(--color-state-warning)]"
      : alertLevel === "critical"
        ? "border-[color:var(--color-state-error)]"
        : "border-[color:var(--color-border-subtle)]"

  return (
    <div
      className={cn(
        "flex h-full flex-col gap-2 rounded-xl border bg-[color:var(--color-surface-elevated)] p-4 shadow-sm",
        alertStyles
      )}
    >
      <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
        <span>{label}</span>
        {alertLevel === "warning" && (
          <AlertTriangle className="size-4 text-[color:var(--color-state-warning)]" />
        )}
        {alertLevel === "critical" && (
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
        )}
      </div>
      <div className="flex items-end gap-2">
        {isLoading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <span className="text-2xl font-semibold text-[color:var(--color-text-primary)]">
            {value}
          </span>
        )}
        {unit && !isLoading ? (
          <span className="text-sm text-[color:var(--color-text-secondary)]">{unit}</span>
        ) : null}
      </div>
      {trend ? (
        <span
          className={cn(
            "text-xs",
            trend.direction === "up"
              ? "text-[color:var(--color-state-success)]"
              : "text-[color:var(--color-state-error)]"
          )}
        >
          {trend.direction === "up" ? "+" : "-"}
          {Math.abs(trend.pct)}% vs prior period
        </span>
      ) : null}
    </div>
  )
}
