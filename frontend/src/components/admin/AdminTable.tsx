import { useEffect, useMemo, useState } from "react"
import type { ReactNode } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

export type ColumnDef<T> = {
  header: ReactNode
  cell: (row: T) => ReactNode
  className?: string
}

interface AdminTableProps<T extends { id?: string }> {
  columns: ColumnDef<T>[]
  data: T[]
  pagination: { page: number; limit: number; total: number; totalPages: number }
  onPageChange: (page: number) => void
  isLoading: boolean
  searchProps?: { value: string; onChange: (value: string) => void; placeholder?: string }
  filterPanel?: ReactNode
  bulkActions?: { label: string; onAction: (selectedIds: string[]) => void }[]
  onRowClick?: (row: T) => void
  emptyState: ReactNode
}

export function AdminTable<T extends { id?: string }>({
  columns,
  data,
  pagination,
  onPageChange,
  isLoading,
  searchProps,
  filterPanel,
  bulkActions,
  onRowClick,
  emptyState,
}: AdminTableProps<T>) {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const hasBulkActions = Boolean(bulkActions && bulkActions.length > 0)
  const allRowIds = useMemo(
    () => data.map((row) => row.id).filter(Boolean) as string[],
    [data]
  )

  useEffect(() => {
    setSelectedIds([])
  }, [data])

  const allSelected = allRowIds.length > 0 && selectedIds.length === allRowIds.length

  function toggleSelectAll() {
    setSelectedIds(allSelected ? [] : allRowIds)
  }

  function toggleSelectRow(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  return (
    <div className="space-y-4">
      {(searchProps || filterPanel || hasBulkActions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            {searchProps && (
              <Input
                value={searchProps.value}
                onChange={(event) => searchProps.onChange(event.target.value)}
                placeholder={searchProps.placeholder ?? "Search"}
                className="max-w-xs"
              />
            )}
            {filterPanel}
          </div>
          {hasBulkActions && (
            <div className="flex flex-wrap gap-2">
              {bulkActions?.map((action) => (
                <Button
                  key={action.label}
                  variant="outline"
                  size="sm"
                  onClick={() => action.onAction(selectedIds)}
                  disabled={selectedIds.length === 0}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <Table>
          <TableHeader>
            <TableRow>
              {hasBulkActions && (
                <TableHead className="w-10">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={() => toggleSelectAll()}
                    aria-label="Select all rows"
                  />
                </TableHead>
              )}
              {columns.map((column, index) => (
                <TableHead key={`col-${String(column.header)}-${index}`} className={column.className}>
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, rowIndex) => (
                <TableRow key={`skeleton-${rowIndex}`}>
                  {hasBulkActions && (
                    <TableCell>
                      <Skeleton className="h-4 w-4" />
                    </TableCell>
                  )}
                  {columns.map((_, colIndex) => (
                    <TableCell key={`skeleton-${rowIndex}-${colIndex}`}>
                      <Skeleton className="h-4 w-full" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + (hasBulkActions ? 1 : 0)}
                  className="py-12"
                >
                  {emptyState}
                </TableCell>
              </TableRow>
            ) : (
              data.map((row) => (
                <TableRow
                  key={row.id ?? JSON.stringify(row)}
                  className={cn(
                    onRowClick
                      ? "cursor-pointer hover:bg-[color:var(--color-surface-elevated-hover)]"
                      : undefined
                  )}
                  onClick={() => onRowClick?.(row)}
                >
                  {hasBulkActions && (
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        checked={row.id ? selectedIds.includes(row.id) : false}
                        onCheckedChange={() => row.id && toggleSelectRow(row.id)}
                        aria-label="Select row"
                      />
                    </TableCell>
                  )}
                  {columns.map((column, index) => (
                    <TableCell key={`${row.id ?? "row"}-${index}`} className={column.className}>
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[color:var(--color-text-secondary)]">
        <span>
          Page {pagination.page} of {pagination.totalPages} — {data.length} of{" "}
          {pagination.total} records
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
            disabled={pagination.page <= 1}
          >
            Prev
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              onPageChange(Math.min(pagination.totalPages, pagination.page + 1))
            }
            disabled={pagination.page >= pagination.totalPages}
          >
            Next
          </Button>
        </div>
      </div>
    </div>
  )
}
