import { useState } from "react"
import { Loader2 } from "lucide-react"
import { useNavigate, useParams } from "react-router"
import { AdminTopBar } from "@/components/admin/AdminTopBar"
import { apiClient } from "@/api/axios"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCreateVariantMutation, useGetUploadSignatureMutation } from "@/hooks/mutations/useAdminMutations"
import type { VariantUploadSignature } from "@/types"
import { formatCurrency } from "@/utils/format"

function createObjectId(): string {
  const timestamp = Math.floor(Date.now() / 1000)
  const timestampHex = timestamp.toString(16).padStart(8, "0")
  const randomBytes = crypto.getRandomValues(new Uint8Array(8))
  const randomHex = Array.from(randomBytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
  return timestampHex + randomHex
}

async function uploadToCloudinary(
  file: File,
  signature: VariantUploadSignature,
  productId: string,
  variantId: string
): Promise<{ url: string; publicId: string }> {
  const formData = new FormData()
  formData.append("file", file)
  formData.append("api_key", signature.apiKey)
  formData.append("timestamp", String(signature.timestamp))
  formData.append("signature", signature.signature)
  formData.append("folder", signature.folder)

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`,
    {
      method: "POST",
      body: formData,
    }
  )
  if (!response.ok) {
    throw new Error(`Cloudinary upload failed (${response.status})`)
  }
  const payload = (await response.json()) as { secure_url: string; public_id: string }
  const result = { url: payload.secure_url, publicId: payload.public_id }

  await apiClient.post("/admin/uploads/register", {
    publicId: result.publicId,
    cloudName: signature.cloudName,
    folder: signature.folder,
    productId,
    variantId,
  })

  return result
}

export default function CreateVariantPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const createVariant = useCreateVariantMutation()
  const getSignature = useGetUploadSignatureMutation()
  const [step, setStep] = useState(1)
  const [variantId] = useState(() => createObjectId())
  const [metadata, setMetadata] = useState({
    sku: "",
    size: "",
    color: "",
    price: "",
    salePrice: "",
    reason: "",
  })
  const [thumbnail, setThumbnail] = useState<{ url: string; publicId: string } | null>(
    null
  )
  const [images, setImages] = useState<
    Array<{ url: string; publicId: string; alt: string }>
  >([])
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [thumbnailError, setThumbnailError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isUploadingThumbnail, setIsUploadingThumbnail] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)

  if (!productId) {
    return (
      <div className="space-y-6">
        <AdminTopBar
          title="Create Variant"
          breadcrumb={[
            { label: "Admin", href: "/admin" },
            { label: "Products", href: "/admin/products" },
            { label: "Missing Product" },
          ]}
        />
        <Card>
          <CardContent className="p-6 text-sm text-[color:var(--color-text-secondary)]">
            Product not found.
          </CardContent>
        </Card>
      </div>
    )
  }

  const canProceedMetadata =
    metadata.sku.trim().length > 1 &&
    metadata.size.trim().length > 0 &&
    metadata.color.trim().length > 0 &&
    Number(metadata.price) > 0 &&
    metadata.reason.trim().length >= 10

  async function handleThumbnailUpload(file: File) {
    if (isUploadingThumbnail || !productId) return
    setIsUploadingThumbnail(true)
    setThumbnailError(null)
    try {
      const signature = await getSignature.mutateAsync({ productId, variantId })
      const nowSeconds = Math.floor(Date.now() / 1000)
      if (nowSeconds >= signature.expiresAt - 10) {
        setThumbnailError("Upload session expired. Please request a new signature.")
        return
      }
      const result = await uploadToCloudinary(file, signature, productId, variantId)
      setThumbnail(result)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed. Please try again."
      setThumbnailError(
        msg.toLowerCase().includes("401") || msg.toLowerCase().includes("403")
          ? "Upload signature expired. Please go back and start again."
          : msg
      )
    } finally {
      setIsUploadingThumbnail(false)
    }
  }

  async function handleImageUpload(file: File) {
    if (isUploadingImage || !productId) return
    setIsUploadingImage(true)
    setImageError(null)
    try {
      const signature = await getSignature.mutateAsync({ productId, variantId })
      const nowSeconds = Math.floor(Date.now() / 1000)
      if (nowSeconds >= signature.expiresAt - 10) {
        setImageError("Upload session expired. Please request a new signature.")
        return
      }
      const result = await uploadToCloudinary(file, signature, productId, variantId)
      setImages((prev) => [
        ...prev,
        {
          url: result.url,
          publicId: result.publicId,
          alt: `${metadata.sku} ${metadata.color} image`,
        },
      ])
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed. Please try again."
      setImageError(
        msg.toLowerCase().includes("401") || msg.toLowerCase().includes("403")
          ? "Upload signature expired. Please go back and start again."
          : msg
      )
    } finally {
      setIsUploadingImage(false)
    }
  }

  function handleDragStart(index: number) {
    setDragIndex(index)
  }

  function handleDrop(index: number) {
    if (dragIndex === null || dragIndex === index) return
    setImages((prev) => {
      const next = [...prev]
      const [moved] = next.splice(dragIndex, 1)
      next.splice(index, 0, moved)
      return next
    })
    setDragIndex(null)
  }

  async function handleSubmit() {
    if (!productId || !thumbnail) return
    setSubmitError(null)
    const payload = {
      variantId,
      sku: metadata.sku.trim(),
      size: metadata.size.trim(),
      color: metadata.color.trim(),
      price: Number(metadata.price),
      salePrice: metadata.salePrice ? Number(metadata.salePrice) : undefined,
      reason: metadata.reason.trim(),
      thumbnailUrl: thumbnail.url,
      thumbnailPublicId: thumbnail.publicId,
      images: images.map((image, index) => ({
        url: image.url,
        publicId: image.publicId,
        alt: image.alt,
        position: index + 1,
      })),
    }
    try {
      await createVariant.mutateAsync({ productId, payload })
      navigate(`/admin/products/${productId}`)
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create variant.")
    }
  }

  return (
    <div className="space-y-6">
      <AdminTopBar
        title="Create Variant"
        breadcrumb={[
          { label: "Admin", href: "/admin" },
          { label: "Products", href: "/admin/products" },
          { label: "New Variant" },
        ]}
      />

      <Card className="border-[color:var(--color-border-default)] bg-[color:var(--color-surface-elevated)]">
        <CardContent className="p-6">
          <div className="mb-4 flex items-center gap-3 text-xs text-[color:var(--color-text-secondary)]">
            <span className={step >= 1 ? "text-[color:var(--color-brand-primary)]" : ""}>
              1. Metadata
            </span>
            <span className={step >= 2 ? "text-[color:var(--color-brand-primary)]" : ""}>
              2. Thumbnail
            </span>
            <span className={step >= 3 ? "text-[color:var(--color-brand-primary)]" : ""}>
              3. Images
            </span>
            <span className={step >= 4 ? "text-[color:var(--color-brand-primary)]" : ""}>
              4. Confirm
            </span>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    SKU
                  </span>
                  <Input
                    value={metadata.sku}
                    onChange={(event) =>
                      setMetadata((prev) => ({ ...prev, sku: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Size
                  </span>
                  <Input
                    value={metadata.size}
                    onChange={(event) =>
                      setMetadata((prev) => ({ ...prev, size: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Color
                  </span>
                  <Input
                    value={metadata.color}
                    onChange={(event) =>
                      setMetadata((prev) => ({ ...prev, color: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Price in paise
                  </span>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={metadata.price}
                    onChange={(event) =>
                      setMetadata((prev) => ({ ...prev, price: event.target.value }))
                    }
                  />
                </label>
                <label className="space-y-1 text-sm">
                  <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                    Sale price
                  </span>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={metadata.salePrice}
                    onChange={(event) =>
                      setMetadata((prev) => ({ ...prev, salePrice: event.target.value }))
                    }
                  />
                </label>
              </div>
              <label className="space-y-1 text-sm">
                <span className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                  Reason
                </span>
                <Textarea
                  rows={3}
                  value={metadata.reason}
                  onChange={(event) =>
                    setMetadata((prev) => ({ ...prev, reason: event.target.value }))
                  }
                />
              </label>
              <div className="flex gap-2">
                <Button
                  onClick={() => setStep(2)}
                  disabled={!canProceedMetadata}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-[color:var(--color-text-secondary)]">
                Upload a thumbnail for this variant.
              </p>
              <div className="space-y-3">
                <Input
                  type="file"
                  accept="image/*"
                  disabled={isUploadingThumbnail || getSignature.isPending}
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) {
                      void handleThumbnailUpload(file)
                    }
                  }}
                />
                {getSignature.isPending && (
                  <p className="flex items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
                    <Loader2 className="size-3 animate-spin" />
                    Requesting upload session...
                  </p>
                )}
                {isUploadingThumbnail && (
                  <p className="flex items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
                    <Loader2 className="size-3 animate-spin" />
                    Uploading...
                  </p>
                )}
              </div>
              {thumbnailError && (
                <p className="text-xs text-[color:var(--color-state-error)]">
                  {thumbnailError}
                </p>
              )}
              {thumbnail && (
                <div className="flex items-center gap-3">
                  <img
                    src={thumbnail.url}
                    alt="Thumbnail preview"
                    className="h-20 w-20 rounded-lg border border-[color:var(--color-border-default)] object-cover"
                  />
                  <div className="text-xs text-[color:var(--color-text-secondary)]">
                    <p className="font-medium text-[color:var(--color-state-success)]">
                      Upload complete
                    </p>
                    <p className="truncate max-w-[200px]">{thumbnail.publicId}</p>
                  </div>
                </div>
              )}
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button onClick={() => setStep(3)} disabled={!thumbnail}>
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-[color:var(--color-text-secondary)]">
                Upload up to 4 additional images.
              </p>
              <Input
                type="file"
                accept="image/*"
                disabled={images.length >= 4 || isUploadingImage || getSignature.isPending}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) {
                    void handleImageUpload(file)
                  }
                }}
              />
              {getSignature.isPending && (
                <p className="flex items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
                  <Loader2 className="size-3 animate-spin" />
                  Requesting upload session...
                </p>
              )}
              {isUploadingImage && (
                <p className="flex items-center gap-2 text-xs text-[color:var(--color-text-secondary)]">
                  <Loader2 className="size-3 animate-spin" />
                  Uploading...
                </p>
              )}
              {imageError && (
                <p className="text-xs text-[color:var(--color-state-error)]">{imageError}</p>
              )}
              <div className="space-y-2">
                {images.map((image, index) => (
                  <div
                    key={image.publicId}
                    draggable
                    onDragStart={() => handleDragStart(index)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => handleDrop(index)}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[color:var(--color-border-subtle)] px-3 py-2 text-xs"
                  >
                    <span className="text-[color:var(--color-text-secondary)]">
                      {image.publicId}
                    </span>
                    <Input
                      value={image.alt}
                      onChange={(event) => {
                        const value = event.target.value
                        setImages((prev) =>
                          prev.map((item, idx) =>
                            idx === index ? { ...item, alt: value } : item
                          )
                        )
                      }}
                      className="max-w-xs"
                      placeholder="Alt text"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== index))}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button onClick={() => setStep(4)}>Continue</Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 text-sm text-[color:var(--color-text-secondary)]">
              <p>Confirm variant details before submission.</p>
              <div className="rounded-lg border border-[color:var(--color-border-subtle)] bg-[color:var(--color-surface-canvas)] p-3">
                <p>SKU: {metadata.sku}</p>
                <p>Size: {metadata.size}</p>
                <p>Color: {metadata.color}</p>
                <p>Price: {formatCurrency(Number(metadata.price) / 100)}</p>
                <p>
                  Sale price:{" "}
                  {metadata.salePrice
                    ? formatCurrency(Number(metadata.salePrice) / 100)
                    : "-"}
                </p>
                <p>Thumbnail: {thumbnail?.publicId}</p>
                <p>Images: {images.length}</p>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep(3)}>
                  Back
                </Button>
                <Button onClick={() => void handleSubmit()} disabled={createVariant.isPending}>
                  {createVariant.isPending ? "Creating..." : "Create Variant"}
                </Button>
              </div>
              {submitError && (
                <p className="text-xs text-[color:var(--color-state-error)]">{submitError}</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
