import { useMemo, useState } from "react"
import { XCircle } from "lucide-react"
import { useNavigate, useParams } from "react-router"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { ConfirmActionModal } from "@/components/admin/ConfirmActionModal"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useUpdateUserRoleMutation, useUpdateUserStatusMutation } from "@/hooks/mutations/useAdminMutations"
import { useAdminUserQuery } from "@/hooks/queries/useAdminQueries"
import type { AdminOrderSummary, AdminSubRole } from "@/types"
import { formatCurrency, formatDate } from "@/utils/format"

export default function UserDetailPage() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useAdminUserQuery(userId)
  const updateStatus = useUpdateUserStatusMutation()
  const updateRole = useUpdateUserRoleMutation()
  const [selectedSubRole, setSelectedSubRole] = useState<AdminSubRole>("CATALOG_ADMIN")

  const user = data?.user
  const recentOrders = data?.recentOrders ?? []

  const columns: ColumnDef<AdminOrderSummary>[] = useMemo(
    () => [
      {
        header: "Order",
        cell: (row) => (
          <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
            {row.orderNumber}
          </span>
        ),
      },
      {
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.status} />,
      },
      {
        header: "Total",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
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

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="User Detail"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Users", href: "/admin/users" },
            { label: "User" },
          ]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  if (isLoading || !user) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="User Detail"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Users", href: "/admin/users" },
            { label: "Loading..." },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Loading user...
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title={user.fullName}
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Users", href: "/admin/users" },
          { label: user.fullName },
        ]}
        action={<Button onClick={() => navigate("/admin/users")}>Back to Users</Button>}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                User Profile
              </p>
              <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
                {user.fullName}
              </h2>
              <p className="text-sm text-[color:var(--color-text-secondary)]">{user.email}</p>
              <p className="text-xs text-[color:var(--color-text-tertiary)]">
                {user.phone || "No phone on file"}
              </p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <AdminStatusBadge status={user.status} />
              <AdminStatusBadge status={user.role} />
              {user.adminSubRole && (
                <span className="text-xs text-[color:var(--color-text-secondary)]">
                  Sub-role: {user.adminSubRole.replaceAll("_", " ")}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 grid gap-3 text-sm text-[color:var(--color-text-secondary)] md:grid-cols-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Email Verified
              </p>
              <p>{user.isEmailVerified ? "Yes" : "No"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Phone Verified
              </p>
              <p>{user.isPhoneVerified ? "Yes" : "No"}</p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Created
              </p>
              <p>{formatDate(user.createdAt)}</p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {user.status === "ACTIVE" ? (
              <ConfirmActionModal
                title="Suspend User"
                description="Suspend this user account."
                requireReason
                confirmLabel="Suspend User"
                isDestructive
                onConfirm={async (reason) => {
                  if (!userId) return
                  await updateStatus.mutateAsync({
                    userId,
                    payload: { status: "SUSPENDED", reason: reason ?? "" },
                  })
                }}
                trigger={<Button variant="destructive">Suspend</Button>}
              />
            ) : (
              <ConfirmActionModal
                title="Reactivate User"
                description="Reactivate this user account."
                requireReason
                confirmLabel="Reactivate User"
                onConfirm={async (reason) => {
                  if (!userId) return
                  await updateStatus.mutateAsync({
                    userId,
                    payload: { status: "ACTIVE", reason: reason ?? "" },
                  })
                }}
                trigger={<Button>Reactivate</Button>}
              />
            )}

            {user.role === "CUSTOMER" ? (
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Admin Sub-Role
                  </p>
                  <Select
                    value={selectedSubRole}
                    onValueChange={(v) => setSelectedSubRole(v as AdminSubRole)}
                  >
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="OPERATIONS_ADMIN">Operations Admin</SelectItem>
                      <SelectItem value="CATALOG_ADMIN">Catalog Admin</SelectItem>
                      <SelectItem value="CONTENT_MODERATOR">Content Moderator</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <ConfirmActionModal
                  title="Promote to Admin"
                  description={`Grant ${selectedSubRole.replaceAll("_", " ")} access to this user.`}
                  requireReason
                  confirmLabel="Promote to Admin"
                  onConfirm={async (reason) => {
                    if (!userId) return
                    await updateRole.mutateAsync({
                      userId,
                      payload: { role: "ADMIN", subRole: selectedSubRole, reason: reason ?? "" },
                    })
                  }}
                  trigger={<Button variant="outline">Promote to Admin</Button>}
                />
              </div>
            ) : (
              <ConfirmActionModal
                title="Demote to Customer"
                description="Remove admin access for this user."
                requireReason
                confirmLabel="Demote to Customer"
                isDestructive
                onConfirm={async (reason) => {
                  if (!userId) return
                  await updateRole.mutateAsync({
                    userId,
                    payload: { role: "CUSTOMER", reason: reason ?? "" },
                  })
                }}
                trigger={<Button variant="destructive">Demote to Customer</Button>}
              />
            )}
          </div>
        </CardContent>
      </Card>

      <AdminTable
        columns={columns}
        data={recentOrders}
        pagination={{ page: 1, limit: recentOrders.length, total: recentOrders.length, totalPages: 1 }}
        onPageChange={() => {}}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No recent orders found.</span>
          </div>
        }
        onRowClick={(row) => navigate(`/admin/orders/${row.id}`)}
      />
    </div>
  )
}
