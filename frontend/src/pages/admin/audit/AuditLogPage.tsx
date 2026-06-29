import { Fragment, useEffect, useMemo, useState } from "react"
import { XCircle } from "lucide-react"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAuditEventsQuery } from "@/hooks/queries/useAdminQueries"
import { useDebounce } from "@/hooks/useDebounce"
import { formatDate } from "@/utils/format"

export default function AuditLogPage() {
  const [page, setPage] = useState(1)
  const [eventTypeInput, setEventTypeInput] = useState("")
  const [entityTypeInput, setEntityTypeInput] = useState("")
  const [actorIdInput, setActorIdInput] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const eventType = useDebounce(eventTypeInput, 300)
  const entityType = useDebounce(entityTypeInput, 300)
  const actorIdRaw = useDebounce(actorIdInput, 300)
  const actorId = /^[a-f\d]{24}$/i.test(actorIdRaw) ? actorIdRaw : undefined
  const { data, isLoading, isError } = useAuditEventsQuery({
    page,
    limit: 20,
    eventType: eventType || undefined,
    entityType: entityType || undefined,
    actorId: actorId || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const items = data?.items ?? []
  const pagination = data?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 }

  const hasFilters = useMemo(
    () => eventTypeInput || entityTypeInput || actorIdInput || dateFrom || dateTo,
    [actorIdInput, dateFrom, dateTo, entityTypeInput, eventTypeInput]
  )

  useEffect(() => {
    setPage(1)
  }, [eventType, entityType, actorId, dateFrom, dateTo])

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Audit Log"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Audit Log" }]}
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
        title="Audit Log"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Audit Log" }]}
      />

      <div className="flex flex-wrap gap-3">
        <Input
          placeholder="Event type"
          value={eventTypeInput}
          onChange={(event) => setEventTypeInput(event.target.value)}
          className="max-w-xs"
        />
        <Input
          placeholder="Entity type"
          value={entityTypeInput}
          onChange={(event) => setEntityTypeInput(event.target.value)}
          className="max-w-xs"
        />
        <div className="flex flex-col">
          <Input
            placeholder="Actor ID"
            value={actorIdInput}
            onChange={(event) => setActorIdInput(event.target.value)}
            className="max-w-xs"
          />
          <span className="mt-1 text-xs text-[color:var(--color-text-tertiary)]">
            Enter a 24-character admin user ID
          </span>
        </div>
        <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
        <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => {
              setEventTypeInput("")
              setEntityTypeInput("")
              setActorIdInput("")
              setDateFrom("")
              setDateTo("")
            }}
          >
            Reset
          </Button>
        )}
      </div>

      <div className="rounded-xl border border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Event Type</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>ID</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading
              ? Array.from({ length: 6 }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    {Array.from({ length: 6 }).map((__, colIndex) => (
                      <TableCell key={`skeleton-${index}-${colIndex}`}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : items.map((item) => (
                  <Fragment key={item.id}>
                    <TableRow>
                      <TableCell>{formatDate(item.createdAt)}</TableCell>
                      <TableCell>{item.eventType}</TableCell>
                      <TableCell>{item.actorName ?? item.actorEmail ?? item.actorId}</TableCell>
                      <TableCell>{item.entityType}</TableCell>
                      <TableCell>{item.entityId}</TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setExpandedId((prev) => (prev === item.id ? null : item.id))
                          }
                        >
                          {expandedId === item.id ? "Hide" : "View"}
                        </Button>
                      </TableCell>
                    </TableRow>
                    {expandedId === item.id && (
                      <TableRow>
                        <TableCell colSpan={6}>
                          <pre className="max-h-72 overflow-auto rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] p-3 text-xs text-[color:var(--color-text-secondary)]">
                            {JSON.stringify(item.metadata, null, 2)}
                          </pre>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                ))}
            {!isLoading && items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-[color:var(--color-text-secondary)]">
                  No audit events found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between text-sm text-[color:var(--color-text-secondary)]">
        <span>
          Page {pagination.page} of {pagination.totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.max(1, pagination.page - 1))}
            disabled={pagination.page <= 1}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(Math.min(pagination.totalPages, pagination.page + 1))}
            disabled={pagination.page >= pagination.totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
