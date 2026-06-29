import { useEffect, useMemo, useState } from "react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { zodResolver } from "@hookform/resolvers/zod"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCreateProductMutation } from "@/hooks/mutations/useAdminMutations"
import { useNavigate } from "react-router"

const schema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().min(5).optional(),
  category: z.string().min(2),
  reason: z.string().min(10),
})

type FormValues = z.infer<typeof schema>

function slugify(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

export default function CreateProductPage() {
  const navigate = useNavigate()
  const createProduct = useCreateProductMutation()
  const [slugTouched, setSlugTouched] = useState(false)
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      slug: "",
      description: "",
      category: "",
      reason: "",
    },
  })

  const nameValue = form.watch("name")

  useEffect(() => {
    if (!slugTouched) {
      form.setValue("slug", slugify(nameValue))
    }
  }, [nameValue, slugTouched, form])

  const submitDisabled = useMemo(
    () => createProduct.isPending || !form.formState.isValid,
    [createProduct.isPending, form.formState.isValid]
  )

  async function onSubmit(values: FormValues) {
    const result = await createProduct.mutateAsync(values)
    const productId = result._id ?? result.id
    if (productId) {
      navigate(`/admin/products/${productId}`)
    }
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Create Product"
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Products", href: "/admin/products" },
          { label: "New Product" },
        ]}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit(onSubmit)}
          >
            <div className="grid gap-4 md:grid-cols-2">
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Name
                </span>
                <Input {...form.register("name")} />
              </label>
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Slug
                </span>
                <Input
                  {...form.register("slug", {
                    onChange: () => setSlugTouched(true),
                  })}
                />
              </label>
            </div>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Category
              </span>
              <Input {...form.register("category")} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Description
              </span>
              <Textarea rows={4} {...form.register("description")} />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Admin reason for creating product
              </span>
              <Textarea rows={3} {...form.register("reason")} />
            </label>
            <Button type="submit" disabled={submitDisabled}>
              {createProduct.isPending ? "Creating..." : "Create Product"}
            </Button>
          </form>
        </CardContent>
      </Card>

    </div>
  )
}
