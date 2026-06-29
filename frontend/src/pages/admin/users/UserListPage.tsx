import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router"
import { CheckCircle, XCircle } from "lucide-react"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useAdminUsersQuery } from "@/hooks/queries/useAdminQueries"
import type { AdminUserListItem } from "@/types"
import { formatDate } from "@/utils/format"
import { useDebounce } from "@/hooks/useDebounce"

export default function UserListPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState("ALL")
  const [role, setRole] = useState("ALL")
  const [searchInput, setSearchInput] = useState("")
  const debouncedSearch = useDebounce(searchInput, 300)
  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, status, role])
  const { data, isLoading, isError } = useAdminUsersQuery({
    page,
    limit: 20,
    status: status === "ALL" ? undefined : status,
    role: role === "ALL" ? undefined : role,
    search: debouncedSearch || undefined,
  })

  const columns: ColumnDef<AdminUserListItem>[] = useMemo(
    () => [
      {
        header: "User",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.fullName}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">
              {row.email}
            </span>
          </div>
        ),
      },
      {
        header: "Role",
        cell: (row) => <AdminStatusBadge status={row.role} />,
      },
      {
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.status} />,
      },
      {
        header: "Verified",
        cell: (row) => (
          <div className="flex items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
            {row.isEmailVerified ? (
              <CheckCircle className="size-4 text-[color:var(--color-state-success)]" />
            ) : (
              <XCircle className="size-4 text-[color:var(--color-state-error)]" />
            )}
            <span>Email</span>
            {row.isPhoneVerified ? (
              <CheckCircle className="size-4 text-[color:var(--color-state-success)]" />
            ) : (
              <XCircle className="size-4 text-[color:var(--color-state-error)]" />
            )}
            <span>Phone</span>
          </div>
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
          title="Users"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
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
        title="Users"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Users" }]}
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
          placeholder: "Search by email, phone, or name",
        }}
        filterPanel={
          <div className="flex flex-wrap gap-3">
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="SUSPENDED">Suspended</SelectItem>
              </SelectContent>
            </Select>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Roles</SelectItem>
                <SelectItem value="CUSTOMER">Customer</SelectItem>
                <SelectItem value="ADMIN">Admin</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              onClick={() => {
                setStatus("ALL")
                setRole("ALL")
                setSearchInput("")
              }}
            >
              Reset
            </Button>
          </div>
        }
        onRowClick={(row) => navigate(`/admin/users/${row.id}`)}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No users found.</span>
          </div>
        }
      />
    </div>
  )
}
