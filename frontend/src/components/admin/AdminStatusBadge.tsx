import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const WARNING_STATUSES = new Set([
  "PENDING",
  "PENDING_PAYMENT",
  "REFUND_PENDING",
  "WARNING",
  "PENDING_PROVIDER",
])

const SUCCESS_STATUSES = new Set([
  "ACTIVE",
  "SUCCESS",
  "APPROVED",
  "DELIVERED",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "CAPTURED",
  "REFUNDED",
])

const ERROR_STATUSES = new Set([
  "SUSPENDED",
  "ERROR",
  "CANCELLED",
  "FAILED",
  "PAYMENT_FAILED",
  "REJECTED",
])

function resolveTone(status: string) {
  const normalized = status.toUpperCase()
  if (ERROR_STATUSES.has(normalized)) return "error"
  if (WARNING_STATUSES.has(normalized)) return "warning"
  if (SUCCESS_STATUSES.has(normalized)) return "success"
  return "neutral"
}

export function AdminStatusBadge({ status }: { status: string }) {
  const tone = resolveTone(status)
  return (
    <Badge
      className={cn(
        "border-transparent text-[color:var(--color-text-primary-on-brand)]",
        tone === "warning" &&
          "bg-[color:var(--color-state-warning)] text-[color:var(--color-text-primary)]",
        tone === "success" &&
          "bg-[color:var(--color-state-success)] text-[color:var(--color-text-primary-on-brand)]",
        tone === "error" &&
          "bg-[color:var(--color-state-error)] text-[color:var(--color-text-primary-on-brand)]",
        tone === "neutral" &&
          "bg-[color:var(--color-border-default)] text-[color:var(--color-text-primary)]"
      )}
    >
      {status.replaceAll("_", " ")}
    </Badge>
  )
}
