import { useMemo, useState } from "react"
import { XCircle } from "lucide-react"
import { useNavigate, useParams } from "react-router"
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge"
import { AdminTable, type ColumnDef } from "@/components/admin/AdminTable"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { ConfirmActionModal } from "@/components/admin/ConfirmActionModal"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  useArchiveProductMutation,
  useDeleteVariantMutation,
  useUpdateProductMutation,
} from "@/hooks/mutations/useAdminMutations"
import { useAdminProductQuery } from "@/hooks/queries/useAdminQueries"
import type { AdminProductVariant } from "@/types"
import { formatCurrency } from "@/utils/format"

export default function ProductDetailPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useAdminProductQuery(productId)
  const updateProduct = useUpdateProductMutation()
  const archiveProduct = useArchiveProductMutation()
  const deleteVariant = useDeleteVariantMutation()

  const product = data?.product
  const variants = data?.variants ?? []
  const [isEditing, setIsEditing] = useState(false)
  const [editValues, setEditValues] = useState({
    name: "",
    slug: "",
    description: "",
    category: "",
    reason: "",
  })
  const [editError, setEditError] = useState<string | null>(null)

  const columns: ColumnDef<AdminProductVariant>[] = useMemo(
    () => [
      {
        header: "SKU",
        cell: (row) => (
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              {row.sku}
            </span>
            <span className="text-xs text-[color:var(--color-text-tertiary)]">
              {row.size} | {row.color}
            </span>
          </div>
        ),
      },
      {
        header: "Price",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {formatCurrency(row.price / 100)}
          </span>
        ),
      },
      {
        header: "Sale",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.salePrice ? formatCurrency(row.salePrice / 100) : "-"}
          </span>
        ),
      },
      {
        header: "Stock",
        cell: (row) => (
          <span className="text-xs text-[color:var(--color-text-secondary)]">
            {row.inventoryStock}
          </span>
        ),
      },
      {
        header: "Status",
        cell: (row) => <AdminStatusBadge status={row.isActive ? "ACTIVE" : "INACTIVE"} />,
      },
      {
        header: "",
        cell: (row) => (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={(event) => {
                event.stopPropagation()
                navigate(`/admin/products/${productId}/variants/${row.id}`)
              }}
            >
              Edit
            </Button>
            <ConfirmActionModal
              title="Delete Variant"
              description="Delete this variant from the catalog."
              requireReason
              confirmLabel="Delete Variant"
              isDestructive
              onConfirm={async (reason) => {
                if (!productId) return
                await deleteVariant.mutateAsync({
                  productId,
                  variantId: row.id,
                  reason: reason ?? "",
                })
              }}
              trigger={
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={(event) => event.stopPropagation()}
                >
                  Delete
                </Button>
              }
            />
          </div>
        ),
      },
    ],
    [deleteVariant, navigate, productId]
  )

  function startEdit() {
    if (!product) return
    setEditError(null)
    setEditValues({
      name: product.name,
      slug: product.slug,
      description: product.description ?? "",
      category: product.category ?? "",
      reason: "",
    })
    setIsEditing(true)
  }

  function cancelEdit() {
    setEditError(null)
    setIsEditing(false)
  }

  async function saveEdit() {
    if (!productId) return
    setEditError(null)
    try {
      await updateProduct.mutateAsync({
        productId,
        payload: editValues,
      })
      setIsEditing(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Update failed")
    }
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Product"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Product" },
          ]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm text-[color:var(--color-text-body)]">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  if (isLoading || !product) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Product"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Loading..." },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Loading product...
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title={product.name}
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Products", href: "/admin/products" },
          { label: product.name },
        ]}
        action={
          <div className="flex gap-2">
            <Button onClick={() => navigate(`/admin/products/${productId}/variants/new`)}>
              Add Variant
            </Button>
            {!product.isArchived && (
              <ConfirmActionModal
                title="Archive Product"
                description="Archive this product and deactivate all variants."
                requireReason
                confirmLabel="Archive Product"
                isDestructive
                onConfirm={async (reason) => {
                  if (!productId) return
                  await archiveProduct.mutateAsync({
                    productId,
                    payload: { reason: reason ?? "" },
                  })
                }}
                trigger={<Button variant="destructive">Archive Product</Button>}
              />
            )}
          </div>
        }
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              Product Metadata
            </h2>
            {!isEditing && (
              <div className="flex flex-wrap items-center gap-2">
                {!product.isArchived && (
                  <ConfirmActionModal
                    title={product.isActive ? "Deactivate Product" : "Activate Product"}
                    description={
                      product.isActive
                        ? "This will hide the product from the storefront."
                        : "This will make the product visible on the storefront."
                    }
                    requireReason
                    confirmLabel={product.isActive ? "Deactivate" : "Activate"}
                    isDestructive={product.isActive}
                    onConfirm={async (reason) => {
                      if (!productId || !reason) return
                      await updateProduct.mutateAsync({
                        productId,
                        payload: { isActive: !product.isActive, reason },
                      })
                    }}
                    trigger={
                      <Button
                        variant={product.isActive ? "outline" : "default"}
                        disabled={updateProduct.isPending}
                      >
                        {product.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    }
                  />
                )}
                <Button variant="outline" onClick={startEdit}>
                  Edit
                </Button>
              </div>
            )}
          </div>
          {isEditing ? (
            <div className="mt-4 space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Name
                  </span>
                  <Input
                    value={editValues.name}
                    onChange={(event) =>
                      setEditValues((prev) => ({ ...prev, name: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Slug
                  </span>
                  <Input
                    value={editValues.slug}
                    onChange={(event) =>
                      setEditValues((prev) => ({ ...prev, slug: event.target.value }))
                    }
                  />
                </label>
              </div>
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Category
                </span>
                <Input
                  value={editValues.category}
                  onChange={(event) =>
                    setEditValues((prev) => ({ ...prev, category: event.target.value }))
                  }
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Description
                </span>
                <Textarea
                  rows={3}
                  value={editValues.description}
                  onChange={(event) =>
                    setEditValues((prev) => ({ ...prev, description: event.target.value }))
                  }
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Reason
                </span>
                <Textarea
                  rows={3}
                  value={editValues.reason}
                  onChange={(event) =>
                    setEditValues((prev) => ({ ...prev, reason: event.target.value }))
                  }
                />
              </label>
              <div className="flex gap-2">
                <Button onClick={() => void saveEdit()} disabled={editValues.reason.trim().length < 10}>
                  Save
                </Button>
                <Button variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
              </div>
              {editError && (
                <p className="text-xs text-[color:var(--color-state-error)]">{editError}</p>
              )}
            </div>
          ) : (
            <div className="mt-4 grid gap-3 text-sm text-[color:var(--color-text-secondary)] md:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Slug
                </p>
                <p>{product.slug}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Category
                </p>
                <p>{product.category}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Description
                </p>
                <p>{product.description || "No description."}</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AdminTable
        columns={columns}
        data={variants}
        pagination={{ page: 1, limit: variants.length, total: variants.length, totalPages: 1 }}
        onPageChange={() => {}}
        isLoading={isLoading}
        emptyState={
          <div className="flex flex-col items-center gap-2 text-center text-sm text-[color:var(--color-text-secondary)]">
            <span>No variants yet.</span>
            <Button onClick={() => navigate(`/admin/products/${productId}/variants/new`)}>
              Add Variant
            </Button>
          </div>
        }
      />
    </div>
  )
}
