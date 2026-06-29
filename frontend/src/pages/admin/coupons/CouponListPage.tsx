import { useEffect, useMemo, useState } from "react"
import { Edit3, Plus, XCircle } from "lucide-react"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  useCreateAdminCouponMutation,
  useUpdateAdminCouponMutation,
} from "@/hooks/mutations/useAdminMutations"
import { useAdminCouponsQuery } from "@/hooks/queries/useAdminQueries"
import { useDebounce } from "@/hooks/useDebounce"
import type {
  AdminCoupon,
  AdminCouponType,
  CreateAdminCouponPayload,
  UpdateAdminCouponPayload,
} from "@/types"
import { formatCurrency, formatDate } from "@/utils/format"

const COUPON_TYPES: AdminCouponType[] = ["FLAT", "PERCENTAGE"]

interface CouponFormState {
  code: string
  type: AdminCouponType
  value: string
  minOrderValue: string
  maxDiscountCap: string
  globalUsageLimit: string
  perUserLimit: string
  expiresAt: string
  isActive: "ACTIVE" | "INACTIVE"
}

const DEFAULT_FORM: CouponFormState = {
  code: "",
  type: "FLAT",
  value: "",
  minOrderValue: "0",
  maxDiscountCap: "",
  globalUsageLimit: "",
  perUserLimit: "1",
  expiresAt: "",
  isActive: "ACTIVE",
}

function toDateTimeLocalValue(value: string | null): string {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  const hours = String(date.getHours()).padStart(2, "0")
  const minutes = String(date.getMinutes()).padStart(2, "0")

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

function normalizeDateTime(value: string): string | null {
  if (!value.trim()) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

function toCreatePayload(form: CouponFormState): CreateAdminCouponPayload {
  return {
    code: form.code.trim(),
    type: form.type,
    value: Number(form.value),
    minOrderValue: Number(form.minOrderValue || "0"),
    maxDiscountCap: form.maxDiscountCap.trim() ? Number(form.maxDiscountCap) : null,
    globalUsageLimit: form.globalUsageLimit.trim()
      ? Number(form.globalUsageLimit)
      : null,
    perUserLimit: Number(form.perUserLimit || "1"),
    expiresAt: normalizeDateTime(form.expiresAt),
    isActive: form.isActive === "ACTIVE",
  }
}

function toUpdatePayload(
  form: CouponFormState,
  coupon: AdminCoupon
): UpdateAdminCouponPayload {
  const canEditRestrictedFields = coupon.usageCount === 0

  return {
    ...(canEditRestrictedFields ? { value: Number(form.value) } : {}),
    ...(canEditRestrictedFields ? { minOrderValue: Number(form.minOrderValue || "0") } : {}),
    ...(canEditRestrictedFields
      ? {
          maxDiscountCap: form.maxDiscountCap.trim()
            ? Number(form.maxDiscountCap)
            : null,
        }
      : {}),
    ...(canEditRestrictedFields
      ? {
          globalUsageLimit: form.globalUsageLimit.trim()
            ? Number(form.globalUsageLimit)
            : null,
        }
      : {}),
    ...(canEditRestrictedFields
      ? { perUserLimit: Number(form.perUserLimit || String(coupon.perUserLimit)) }
      : {}),
    expiresAt: normalizeDateTime(form.expiresAt),
    isActive: form.isActive === "ACTIVE",
  }
}

function toEditForm(coupon: AdminCoupon): CouponFormState {
  return {
    code: coupon.code,
    type: coupon.type,
    value: String(coupon.value),
    minOrderValue: String(coupon.minOrderValue),
    maxDiscountCap: coupon.maxDiscountCap === null ? "" : String(coupon.maxDiscountCap),
    globalUsageLimit:
      coupon.globalUsageLimit === null ? "" : String(coupon.globalUsageLimit),
    perUserLimit: String(coupon.perUserLimit),
    expiresAt: toDateTimeLocalValue(coupon.expiresAt),
    isActive: coupon.isActive ? "ACTIVE" : "INACTIVE",
  }
}

function formatCouponValue(coupon: AdminCoupon): string {
  if (coupon.type === "PERCENTAGE") {
    return `${coupon.value}%`
  }

  return formatCurrency(coupon.value)
}

function CouponFormFields({
  form,
  onChange,
  readOnlyIdentity = false,
  disableRestrictedFields = false,
}: {
  form: CouponFormState
  onChange: (updater: (current: CouponFormState) => CouponFormState) => void
  readOnlyIdentity?: boolean
  disableRestrictedFields?: boolean
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <div className="space-y-2">
        <Label htmlFor="coupon-code">Coupon code</Label>
        <Input
          id="coupon-code"
          value={form.code}
          disabled={readOnlyIdentity}
          onChange={(event) => onChange((current) => ({ ...current, code: event.target.value }))}
          placeholder="SUMMER25"
        />
      </div>
      <div className="space-y-2">
        <Label>Coupon type</Label>
        <Select
          value={form.type}
          disabled={readOnlyIdentity}
          onValueChange={(value) =>
            onChange((current) => ({
              ...current,
              type: value as AdminCouponType,
            }))
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {COUPON_TYPES.map((option) => (
              <SelectItem key={option} value={option}>
                {option.replaceAll("_", " ")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>{form.type === "PERCENTAGE" ? "Discount percent" : "Discount amount"}</Label>
        <Input
          type="number"
          min="0"
          max={form.type === "PERCENTAGE" ? "100" : undefined}
          step="0.01"
          disabled={disableRestrictedFields}
          value={form.value}
          onChange={(event) =>
            onChange((current) => ({ ...current, value: event.target.value }))
          }
          placeholder={form.type === "PERCENTAGE" ? "10" : "500"}
        />
      </div>
      <div className="space-y-2">
        <Label>Status</Label>
        <Select
          value={form.isActive}
          onValueChange={(value) =>
            onChange((current) => ({
              ...current,
              isActive: value as "ACTIVE" | "INACTIVE",
            }))
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ACTIVE">Active</SelectItem>
            <SelectItem value="INACTIVE">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Minimum order value</Label>
        <Input
          type="number"
          min="0"
          step="0.01"
          disabled={disableRestrictedFields}
          value={form.minOrderValue}
          onChange={(event) =>
            onChange((current) => ({ ...current, minOrderValue: event.target.value }))
          }
        />
      </div>
      <div className="space-y-2">
        <Label>Maximum discount cap</Label>
        <Input
          type="number"
          min="0"
          step="0.01"
          disabled={disableRestrictedFields}
          value={form.maxDiscountCap}
          onChange={(event) =>
            onChange((current) => ({ ...current, maxDiscountCap: event.target.value }))
          }
          placeholder="Leave blank for none"
        />
      </div>
      <div className="space-y-2">
        <Label>Global usage limit</Label>
        <Input
          type="number"
          min="0"
          step="1"
          disabled={disableRestrictedFields}
          value={form.globalUsageLimit}
          onChange={(event) =>
            onChange((current) => ({ ...current, globalUsageLimit: event.target.value }))
          }
          placeholder="Leave blank for unlimited"
        />
      </div>
      <div className="space-y-2">
        <Label>Per-user limit</Label>
        <Input
          type="number"
          min="0"
          step="1"
          disabled={disableRestrictedFields}
          value={form.perUserLimit}
          onChange={(event) =>
            onChange((current) => ({ ...current, perUserLimit: event.target.value }))
          }
          placeholder="0 means unlimited"
        />
      </div>
      <div className="space-y-2 md:col-span-2">
        <Label>Expiry</Label>
        <Input
          type="datetime-local"
          value={form.expiresAt}
          onChange={(event) =>
            onChange((current) => ({ ...current, expiresAt: event.target.value }))
          }
        />
      </div>
    </div>
  )
}

export default function CouponListPage() {
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState("")
  const [typeFilter, setTypeFilter] = useState<AdminCouponType | "ALL">("ALL")
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL")
  const [createForm, setCreateForm] = useState<CouponFormState>(DEFAULT_FORM)
  const [editingCoupon, setEditingCoupon] = useState<AdminCoupon | null>(null)
  const [editForm, setEditForm] = useState<CouponFormState | null>(null)
  const debouncedSearch = useDebounce(searchInput, 300)

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, typeFilter, statusFilter])

  const { data, isLoading, isError } = useAdminCouponsQuery({
    page,
    limit: 20,
    search: debouncedSearch || undefined,
    type: typeFilter === "ALL" ? undefined : typeFilter,
    isActive:
      statusFilter === "ALL" ? undefined : statusFilter === "ACTIVE",
  })

  const createCoupon = useCreateAdminCouponMutation()
  const updateCoupon = useUpdateAdminCouponMutation()

  const columns: ColumnDef<AdminCoupon>[] = useMemo(
    () => [
      {
        header: "Coupon",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.code}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">
              Updated {formatDate(row.updatedAt)}
            </span>
          </div>
        ),
      },
      {
        header: "Type",
        cell: (row) => <AdminStatusBadge status={row.type} />,
      },
      {
        header: "Value",
        cell: (row) => (
          <div className="flex flex-col text-xs text-[color:var(--color-text-secondary)]">
            <span className="text-sm text-[color:var(--color-text-primary)]">
              {formatCouponValue(row)}
            </span>
            <span>Min order {formatCurrency(row.minOrderValue)}</span>
            <span>
              Cap{" "}
              {row.maxDiscountCap === null
                ? "None"
                : formatCurrency(row.maxDiscountCap)}
            </span>
          </div>
        ),
      },
      {
        header: "Usage",
        cell: (row) => (
          <div className="flex flex-col text-xs text-[color:var(--color-text-secondary)]">
            <span>Used {row.usageCount} times</span>
            <span>
              Global {row.globalUsageLimit === null ? "Unlimited" : row.globalUsageLimit}
            </span>
            <span>Per user {row.perUserLimit === 0 ? "Unlimited" : row.perUserLimit}</span>
          </div>
        ),
      },
      {
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.isActive ? "ACTIVE" : "INACTIVE"} />,
      },
      {
        header: "Expiry",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.expiresAt ? formatDate(row.expiresAt) : "No expiry"}
          </span>
        ),
      },
      {
        header: "Action",
        cell: (row) => (
          <Button
            variant="outline"
            size="sm"
            className="gap-2"
            onClick={(event) => {
              event.stopPropagation()
              setEditingCoupon(row)
              setEditForm(toEditForm(row))
            }}
          >
            <Edit3 className="size-4" />
            Edit
          </Button>
        ),
      },
    ],
    []
  )

  async function handleCreate() {
    await createCoupon.mutateAsync(toCreatePayload(createForm))
    setCreateForm(DEFAULT_FORM)
  }

  async function handleUpdate() {
    if (!editingCoupon || !editForm) return
    await updateCoupon.mutateAsync({
      couponId: editingCoupon.id,
      payload: toUpdatePayload(editForm, editingCoupon),
    })
    setEditingCoupon(null)
    setEditForm(null)
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Coupons"
          breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Coupons" }]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load coupons. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Coupons"
        breadcrumb={[{ label: "Admin", href: "/admin" }, { label: "Coupons" }]}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardHeader>
          <CardTitle>Create Coupon</CardTitle>
          <CardDescription>
            Flat discounts are entered in rupees. Percentage discounts use normal
            percentage values.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <CouponFormFields form={createForm} onChange={(updater) => setCreateForm(updater)} />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-text-secondary)]">
            <span>
              After first redemption, only the active state and expiry can be edited.
            </span>
            <Button
              className="gap-2"
              onClick={() => void handleCreate()}
              disabled={createCoupon.isPending}
            >
              <Plus className="size-4" />
              {createCoupon.isPending ? "Creating..." : "Create coupon"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <AdminTable
        columns={columns}
        data={data?.items ?? []}
        pagination={data?.pagination ?? { page: 1, limit: 20, total: 0, totalPages: 1 }}
        onPageChange={setPage}
        isLoading={isLoading}
        searchProps={{
          value: searchInput,
          onChange: setSearchInput,
          placeholder: "Search by coupon code",
        }}
        filterPanel={
          <div className="flex flex-wrap gap-3">
            <Select
              value={typeFilter}
              onValueChange={(value) =>
                setTypeFilter(value as AdminCouponType | "ALL")
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                {COUPON_TYPES.map((option) => (
                  <SelectItem key={option} value={option}>
                    {option.replaceAll("_", " ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as "ALL" | "ACTIVE" | "INACTIVE")
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="ghost"
              onClick={() => {
                setSearchInput("")
                setTypeFilter("ALL")
                setStatusFilter("ALL")
              }}
            >
              Reset
            </Button>
          </div>
        }
        onRowClick={(row) => {
          setEditingCoupon(row)
          setEditForm(toEditForm(row))
        }}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No coupons found.</span>
          </div>
        }
      />

      {editingCoupon && editForm ? (
        <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
          <CardHeader>
            <CardTitle>Edit {editingCoupon.code}</CardTitle>
            <CardDescription>
              {editingCoupon.usageCount > 0
                ? "This coupon has already been used, so only active state and expiry can change."
                : "This coupon has not been used yet, so amount and limit changes are still allowed."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <CouponFormFields
              form={editForm}
              onChange={(updater) => setEditForm((current) => (current ? updater(current) : current))}
              readOnlyIdentity
              disableRestrictedFields={editingCoupon.usageCount > 0}
            />
            <div className="flex flex-wrap justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => {
                  setEditingCoupon(null)
                  setEditForm(null)
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleUpdate()}
                disabled={updateCoupon.isPending}
              >
                {updateCoupon.isPending ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
