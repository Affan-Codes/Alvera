import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { XCircle } from "lucide-react"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAdminProductsQuery } from "@/hooks/queries/useAdminQueries"
import type { AdminProductListItem } from "@/types"
import { formatDate } from "@/utils/format"
import { useDebounce } from "@/hooks/useDebounce"

export default function ProductListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [category, setCategory] = useState("")
  const [isActive, setIsActive] = useState("ALL")
  const [isArchived, setIsArchived] = useState("ALL")
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebounce(searchInput, 300)
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, category, isActive, isArchived])
  const { data, isLoading, isError } = useAdminProductsQuery({
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    category: category || undefined,
    isActive: isActive === "ALL" ? undefined : isActive === "ACTIVE",
    isArchived: isArchived === "ALL" ? undefined : isArchived === "ARCHIVED",
  })

  const columns: ColumnDef<AdminProductListItem>[] = useMemo(
    () => [
      {
        header: "Product",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.name}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">{row.slug}</span>
          </div>
        ),
      },
      {
        header: "Category",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.category}
          </span>
        ),
      },
      {
        header: "Status",
        cell: (row) => {
          const status = row.isArchived ? "ARCHIVED" : row.isActive ? "ACTIVE" : "INACTIVE"
          return <AdminStatusBadge status={status} />
        },
      },
      {
        header: "Variants",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.variantCount}
          </span>
        ),
      },
      {
        header: "Total Stock",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.totalStock}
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

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Products"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Products" }]}
          action={
            <Button onClick={() => navigate("/admin/products/new")}>New Product</Button>
          }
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
        title="Products"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Products" }]}
        action={
          <Button onClick={() => navigate("/admin/products/new")}>New Product</Button>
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
          placeholder: "Search products...",
        }}
        filterPanel={
          <div className="flex flex-wrap gap-3">
            <Input
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Category"
              className="w-[180px]"
            />
            <Select value={isActive} onValueChange={setIsActive}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Active" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Activity</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={isArchived} onValueChange={setIsArchived}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Archive" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All States</SelectItem>
                <SelectItem value="ARCHIVED">Archived</SelectItem>
                <SelectItem value="LIVE">Not Archived</SelectItem>
              </SelectContent>
            </Select>
          </div>
        }
        onRowClick={(row) => navigate(`/admin/products/${row.id}`)}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No products found.</span>
          </div>
        }
      />
    </div>
  )
}
