import { useEffect, useState } from "react"
import { XCircle } from "lucide-react"
import { useNavigate, useParams } from "react-router"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useUpdateVariantMutation } from "@/hooks/mutations/useAdminMutations"
import { useAdminProductQuery } from "@/hooks/queries/useAdminQueries"

export default function EditVariantPage() {
  const { productId, variantId } = useParams()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useAdminProductQuery(productId)
  const updateVariant = useUpdateVariantMutation()
  const [form, setForm] = useState({
    size: "",
    color: "",
    price: "",
    salePrice: "",
    isActive: true,
    reason: "",
  })

  useEffect(() => {
    const variant = data?.variants.find((item) => item.id === variantId)
    if (variant) {
      setForm({
        size: variant.size,
        color: variant.color,
        price: String(variant.price),
        salePrice: variant.salePrice ? String(variant.salePrice) : "",
        isActive: variant.isActive,
        reason: "",
      })
    }
  }, [data?.variants, variantId])

  const variantExists = Boolean(data?.variants.find((item) => item.id === variantId))

  if (isLoading) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Edit Variant"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Loading..." },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Loading variant...
          </CardContent>
        </Card>
      </div>
    )
  }

  if (isError) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Edit Variant"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Edit Variant" },
          ]}
        />
        <div className="flex items-center gap-3 rounded-xl border border-[color:var(--color-state-error)] bg-[color:var(--color-state-error-subtle)] px-4 py-3 text-sm">
          <XCircle className="size-4 text-[color:var(--color-state-error)]" />
          <span>Failed to load variant data. Please refresh or try again.</span>
        </div>
      </div>
    )
  }

  if (!variantExists) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Edit Variant"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Variant Not Found" },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Variant not found.
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Edit Variant"
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Products", href: "/admin/products" },
          { label: "Edit Variant" },
        ]}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Size
              </span>
              <Input
                value={form.size}
                onChange={(event) => setForm((prev) => ({ ...prev, size: event.target.value }))}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Color
              </span>
              <Input
                value={form.color}
                onChange={(event) => setForm((prev) => ({ ...prev, color: event.target.value }))}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Price (paise)
              </span>
              <Input
                type="number"
                value={form.price}
                onChange={(event) => setForm((prev) => ({ ...prev, price: event.target.value }))}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Sale Price (paise)
              </span>
              <Input
                type="number"
                value={form.salePrice}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, salePrice: event.target.value }))
                }
              />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm text-[color:var(--color-text-secondary)]">
            <Checkbox
              checked={form.isActive}
              onCheckedChange={(checked) =>
                setForm((prev) => ({ ...prev, isActive: Boolean(checked) }))
              }
            />
            Active variant
          </label>
          <label className="mt-4 space-y-1 text-sm">
            <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
              Reason
            </span>
            <Textarea
              rows={3}
              value={form.reason}
              onChange={(event) => setForm((prev) => ({ ...prev, reason: event.target.value }))}
            />
          </label>
          <div className="mt-4 flex gap-2">
            <Button
              onClick={() => {
                if (!productId || !variantId) return
                void updateVariant
                  .mutateAsync({
                    productId,
                    variantId,
                    payload: {
                      size: form.size,
                      color: form.color,
                      price: form.price ? Number(form.price) : undefined,
                      salePrice:
                        form.salePrice.trim().length === 0
                          ? null
                          : Number(form.salePrice),
                      isActive: form.isActive,
                      reason: form.reason,
                    },
                  })
                  .then(() => {
                    navigate(`/admin/products/${productId}`)
                  })
              }}
              disabled={form.reason.trim().length < 10}
            >
              Save Changes
            </Button>
            <Button variant="outline" onClick={() => navigate(`/admin/products/${productId}`)}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
