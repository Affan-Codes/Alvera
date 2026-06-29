import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  ArrowRight,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Truck,
  UserCircle,
} from "lucide-react";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";
import { EmptyState } from "@/components/common/EmptyState";
import { NewArrivalCard } from "@/components/common/NewArrivalCard";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { SectionLabel } from "@/components/common/SectionLabel";
import { StarRatingDisplay, StarRatingInput } from "@/components/common/StarRating";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useUpsertReviewMutation } from "@/hooks/mutations/useCatalogMutations";
import { useMeQuery } from "@/hooks/queries/useAuthQueries";
import {
  useProductBySlugQuery,
  useProductReviewsQuery,
  useProductsQuery,
} from "@/hooks/queries/useCatalogQueries";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useCartStore } from "@/state/cart.store";
import type { ProductDetailVariant } from "@/types";
import type { ProductReview } from "@/types/review.types";
import { ROUTES } from "@/utils/constants";
import { getErrorMessage } from "@/utils/errors";
import { formatCurrency, formatDate } from "@/utils/format";
import { AUTH_EASE, fadeUp, staggerContainer, staggerItem } from "@/utils/motion";
import { glassPanelClass } from "@/utils/styles";
import { toast } from "@/utils/toast";

const reviewSchema = z.object({
  rating: z.number().int().min(1, "Please select a rating").max(5),
  title: z.string().min(3, "Title must be at least 3 characters").max(120),
  comment: z.string().min(10, "Comment must be at least 10 characters").max(1000),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

const trustSignals = [
  { icon: Truck, text: "Free delivery above \u20B91,999" },
  { icon: RotateCcw, text: "15-day returns, no questions asked" },
  { icon: ShieldCheck, text: "Secured payment" },
] as const;

const CARE_ITEMS = [
  "Dry clean recommended",
  "Do not tumble dry",
  "Iron on low heat",
  "Store folded in a cool dry place",
] as const;
function buildGalleryImages(variant: ProductDetailVariant | null, productName: string) {
  if (!variant) return [];
  const deduped = new Map<string, { url: string; alt: string }>();
  if (variant.thumbnailUrl) {
    deduped.set(variant.thumbnailUrl, {
      url: variant.thumbnailUrl,
      alt: `${productName} - main image`,
    });
  }
  for (const img of variant.images) {
    if (!deduped.has(img.url)) deduped.set(img.url, img);
  }
  return [...deduped.values()];
}

function RatingSummaryBar({ reviews }: { reviews: ProductReview[] }) {
  if (reviews.length === 0) return null;
  const counts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((review) => review.rating === star).length,
  }));
  const max = Math.max(...counts.map((c) => c.count), 1);
  return (
    <div className="space-y-2">
      {counts.map(({ star, count }) => (
        <div key={star} className="flex items-center gap-3">
          <span className="w-3 text-right text-xs text-muted-foreground">{star}</span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/40">
            <motion.div
              initial={{ width: 0 }}
              whileInView={{ width: `${(count / max) * 100}%` }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: AUTH_EASE, delay: (5 - star) * 0.06 }}
              className="h-full rounded-full bg-[var(--color-brand-secondary)]"
            />
          </div>
          <span className="w-4 text-xs text-muted-foreground">{count}</span>
        </div>
      ))}
    </div>
  );
}
export default function ProductPage() {
  const { productSlug = "" } = useParams();
  const { data, isLoading, isError } = useProductBySlugQuery(productSlug);
  const { data: currentUser } = useMeQuery();
  const addItem = useCartStore((state) => state.addItem);

  usePageMeta(data?.name ?? "Product", data?.description?.trim() ? data.description : undefined);

  const productId = data?.id ?? "";
  const [reviewPage, setReviewPage] = useState(1);
  const [reviewItems, setReviewItems] = useState<ProductReview[]>([]);
  const { data: reviews } = useProductReviewsQuery(productId, reviewPage, 9);
  const { data: relatedData } = useProductsQuery(
    data?.category ? { category: data.category, limit: 8, page: 1 } : { limit: 8, page: 1 }
  );

  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [selectedImageUrl, setSelectedImageUrl] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [hoverRating, setHoverRating] = useState(0);

  const reviewMutation = useUpsertReviewMutation(productId);
  const reviewForm = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 5, title: "", comment: "" },
  });

  const selectedVariant =
    data?.variants.find((v) => v.id === selectedVariantId) ?? data?.variants[0] ?? null;

  const galleryImages = useMemo(
    () => buildGalleryImages(selectedVariant, data?.name ?? "Product"),
    [selectedVariant, data?.name]
  );

  const currentGalleryImage =
    galleryImages.find((img) => img.url === selectedImageUrl) ?? galleryImages[0] ?? null;

  const effectivePrice = selectedVariant
    ? selectedVariant.salePrice !== null
      ? selectedVariant.salePrice
      : selectedVariant.price
    : null;

  const relatedProducts = useMemo(
    () => (relatedData?.items ?? []).filter((p) => p.slug !== data?.slug).slice(0, 6),
    [relatedData, data?.slug]
  );

  const allSizes = useMemo(
    () => Array.from(new Set(data?.variants.map((v) => v.size) ?? [])),
    [data?.variants]
  );

  const colorsForSelectedSize = useMemo(
    () =>
      Array.from(
        new Set(
          (data?.variants ?? [])
            .filter((v) => !selectedVariant || v.size === selectedVariant.size)
            .map((v) => v.color)
        )
      ),
    [data?.variants, selectedVariant]
  );

  useEffect(() => {
    if (!data?.variants.length) return;
    const firstId = data.variants[0]?.id ?? "";
    setSelectedVariantId((cur) => {
      if (cur && data.variants.some((v) => v.id === cur)) return cur;
      return firstId;
    });
  }, [data?.variants]);

  useEffect(() => {
    if (!selectedVariant) return;
    setQuantity((cur) => (selectedVariant.availability ? Math.min(Math.max(cur, 1), 20) : 1));
  }, [selectedVariant]);

  useEffect(() => {
    setSelectedImageUrl(galleryImages[0]?.url ?? "");
  }, [galleryImages]);

  useEffect(() => {
    setReviewPage(1);
    setReviewItems([]);
  }, [productId]);

  useEffect(() => {
    if (!reviews?.items) return;
    setReviewItems((prev) => {
      if (reviewPage === 1) return reviews.items;
      const next = new Map(prev.map((review) => [review._id, review]));
      for (const review of reviews.items) {
        next.set(review._id, review);
      }
      return Array.from(next.values());
    });
  }, [reviews?.items, reviewPage]);

  if (isLoading) return <PageSkeleton variant="product" />;

  if (isError || !data) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <EmptyState
          title="Not Available"
          description="This product isn't available right now. It may have been removed or sold out."
          actionLabel="Back to collection"
          onAction={() => window.history.back()}
        />
      </div>
    );
  }

  const description = data.description.trim();

  return (
    <div className="pb-24 lg:pb-0">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <nav className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          <Link to={ROUTES.home} className="transition-colors hover:text-foreground">
            Collection
          </Link>
          <span>/</span>
          <Link
            to={`${ROUTES.home}?category=${encodeURIComponent(data.category)}`}
            className="transition-colors hover:text-foreground"
          >
            {data.category}
          </Link>
          <span>/</span>
          <span className="line-clamp-1 text-foreground">{data.name}</span>
        </nav>
      </div>

      <section className="relative overflow-hidden border-b border-border/30 bg-[var(--color-surface-canvas)] px-4 py-12 sm:px-6 lg:px-8">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 8% 25%, var(--color-auth-orb-brand), transparent 52%),
              radial-gradient(ellipse at 92% 75%, var(--color-auth-orb-accent), transparent 48%)
            `,
          }}
        />
        <div className="relative mx-auto max-w-7xl space-y-5">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: AUTH_EASE }}
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/70 px-4 py-1.5 text-[11px] uppercase tracking-[0.22em] text-[var(--color-brand-primary)] backdrop-blur-sm">
              <span className="h-1 w-1 rounded-full bg-[var(--color-brand-primary)]" />
              {data.category}
            </span>
          </motion.div>

          <motion.h1
            className="max-w-4xl font-[family-name:var(--font-display)] text-5xl font-semibold leading-[0.88] text-foreground sm:text-6xl lg:text-7xl"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.08, ease: AUTH_EASE }}
          >
            {data.name}
          </motion.h1>

          <motion.div
            className="flex flex-wrap items-center gap-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <div className="h-px w-10 bg-[var(--color-brand-primary)]/30" />
            <div className="flex items-center gap-3">
              <StarRatingDisplay rating={data.ratingAverage} />
              <span className="text-sm text-muted-foreground">
                {data.ratingAverage.toFixed(1)} {"\u00B7"} {data.reviewCount}{" "}
                {data.reviewCount === 1 ? "review" : "reviews"}
              </span>
            </div>
          </motion.div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
            <div className={`${glassPanelClass} p-3 sm:p-4`}>
              <div className="overflow-hidden rounded-[1.4rem] bg-[var(--color-surface-elevated)]/50">
                <AnimatePresence mode="wait" initial={false}>
                  {currentGalleryImage ? (
                    <motion.img
                      key={currentGalleryImage.url}
                      src={currentGalleryImage.url}
                      alt={currentGalleryImage.alt}
                      loading="eager"
                      className="aspect-[3/4] w-full object-cover"
                      initial={{ opacity: 0.3, scale: 1.02 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0.3, scale: 0.98 }}
                      transition={{ duration: 0.35, ease: AUTH_EASE }}
                    />
                  ) : (
                    <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-4 bg-[var(--color-surface-elevated)]">
                      <span className="font-[family-name:var(--font-display)] text-8xl text-[var(--color-brand-primary)]/10">
                        {"\u2726"}
                      </span>
                      <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/40">
                        Image coming soon
                      </span>
                    </div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {galleryImages.length > 1 ? (
              <div className="scrollbar-none flex gap-2.5 overflow-x-auto pb-1">
                {galleryImages.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setSelectedImageUrl(img.url)}
                    className={`shrink-0 overflow-hidden rounded-[1rem] border-2 transition-all duration-200 ${
                      selectedImageUrl === img.url
                        ? "border-[var(--color-brand-primary)] shadow-[0_0_0_2px_var(--color-brand-primary-subtle)]"
                        : "border-transparent opacity-60 hover:border-border hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.alt}
                      loading="lazy"
                      className="h-20 w-16 object-cover sm:h-24 sm:w-20"
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: AUTH_EASE }}
            className={`${glassPanelClass} h-fit p-6 sm:p-8`}
          >
            <div className="space-y-7">
              {description ? (
                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                    About this piece
                  </p>
                  <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {description}
                  </p>
                </div>
              ) : null}
              {allSizes.length > 1 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Size
                    </p>
                    {selectedVariant?.size ? (
                      <p className="text-xs font-medium text-foreground">{selectedVariant.size}</p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {allSizes.map((size) => {
                      const sv =
                        data.variants.find(
                          (v) =>
                            v.size === size && (!selectedVariant || v.color === selectedVariant.color)
                        ) ?? data.variants.find((v) => v.size === size);
                      const isSelected = selectedVariant?.size === size;
                      const isUnavailable = !sv?.availability;
                      return (
                        <button
                          key={size}
                          type="button"
                          disabled={isUnavailable}
                          onClick={() => {
                            if (sv) setSelectedVariantId(sv.id);
                          }}
                          className={`relative min-w-[3.2rem] rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-200 ${
                            isSelected
                              ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-foreground shadow-[0_0_0_1px_var(--color-brand-primary)]"
                              : "border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:text-foreground"
                          } ${isUnavailable ? "cursor-not-allowed opacity-35 line-through" : ""}`}
                        >
                          {size}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {colorsForSelectedSize.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Colour
                    </p>
                    {selectedVariant?.color ? (
                      <p className="text-xs font-medium capitalize text-foreground">
                        {selectedVariant.color}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {colorsForSelectedSize.map((color) => {
                      const cv =
                        data.variants.find(
                          (v) =>
                            v.color === color && (!selectedVariant || v.size === selectedVariant.size)
                        ) ?? data.variants.find((v) => v.color === color);
                      const isSelected = selectedVariant?.color === color;
                      const isUnavailable = !cv?.availability;
                      return (
                        <button
                          key={color}
                          type="button"
                          disabled={isUnavailable}
                          onClick={() => {
                            if (cv) setSelectedVariantId(cv.id);
                          }}
                          className={`rounded-xl border px-4 py-2 text-sm font-medium capitalize transition-all duration-200 ${
                            isSelected
                              ? "border-[var(--color-brand-primary)] bg-[var(--color-brand-primary-subtle)] text-foreground shadow-[0_0_0_1px_var(--color-brand-primary)]"
                              : "border-border/60 bg-card/50 text-muted-foreground hover:border-border hover:text-foreground"
                          } ${isUnavailable ? "cursor-not-allowed opacity-35 line-through" : ""}`}
                        >
                          {color}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {selectedVariant ? (
                <>
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-[family-name:var(--font-display)] text-4xl font-semibold text-foreground">
                      {effectivePrice !== null ? formatCurrency(effectivePrice / 100) : "\u2014"}
                    </span>
                    {selectedVariant.salePrice !== null ? (
                      <>
                        <span className="text-xl text-muted-foreground line-through">
                          {formatCurrency(selectedVariant.price / 100)}
                        </span>
                        <span className="rounded-full bg-[var(--color-brand-secondary-subtle)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--color-brand-secondary)]">
                          Sale
                        </span>
                      </>
                    ) : null}
                  </div>

                  <div className="space-y-2.5">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                      Quantity
                    </p>
                    <div className="inline-flex items-center rounded-full border border-border/60 bg-card/60 p-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        disabled={quantity <= 1 || !selectedVariant.availability}
                        onClick={() => setQuantity((v) => Math.max(1, v - 1))}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <motion.span
                        key={quantity}
                        initial={{ scale: 0.85, opacity: 0.5 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="w-10 text-center text-sm font-semibold text-foreground"
                      >
                        {quantity}
                      </motion.span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        disabled={quantity >= 20 || !selectedVariant.availability}
                        onClick={() => setQuantity((v) => Math.min(20, v + 1))}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <AuthButtonMotion className="w-full" disabled={!selectedVariant.availability}>
                      <Button
                        className="h-14 w-full rounded-2xl text-sm font-medium uppercase tracking-[0.12em]"
                        disabled={!selectedVariant.availability}
                        onClick={() => {
                          if (effectivePrice === null) return;
                          addItem(
                            {
                              productId: data.id,
                              productSlug: data.slug,
                              productName: data.name,
                              variantId: selectedVariant.id,
                              sku: selectedVariant.sku,
                              size: selectedVariant.size || undefined,
                              color: selectedVariant.color || undefined,
                              unitPrice: effectivePrice / 100,
                              originalPrice:
                                selectedVariant.salePrice !== null &&
                                selectedVariant.salePrice !== undefined
                                  ? selectedVariant.price / 100
                                  : undefined,
                              currency: "INR",
                              maxStock: selectedVariant.availability ? 20 : 0,
                              imageUrl: selectedVariant.thumbnailUrl || undefined,
                            },
                            quantity
                          );
                          toast.success(
                            "Added to bag",
                            `${data.name} (${selectedVariant.size}${
                              selectedVariant.color ? `, ${selectedVariant.color}` : ""
                            }) added.`
                          );
                        }}
                      >
                        {selectedVariant.availability ? (
                          <>
                            Add to Bag <ShoppingBag className="h-4 w-4" />
                          </>
                        ) : (
                          "Sold Out"
                        )}
                      </Button>
                    </AuthButtonMotion>

                    <Button
                      asChild
                      variant="outline"
                      className="h-11 w-full rounded-2xl border-border/60 bg-card/50 text-sm uppercase tracking-[0.1em]"
                    >
                      <Link to={ROUTES.cart}>View Bag</Link>
                    </Button>
                  </div>
                </>
              ) : null}
              <div className="rounded-2xl border border-border/40 bg-[var(--color-surface-canvas-subtle)] p-4">
                <div className="space-y-3">
                  {trustSignals.map(({ icon: Icon, text }) => (
                    <div key={text} className="flex items-center gap-3 text-sm text-muted-foreground">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand-primary-subtle)]">
                        <Icon className="h-3.5 w-3.5 text-[var(--color-brand-primary)]" />
                      </div>
                      {text}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  Care Instructions
                </p>
                <ul className="space-y-1.5">
                  {CARE_ITEMS.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--color-brand-primary)]/40" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-12 grid gap-8 lg:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <SectionLabel>Customer Reviews</SectionLabel>
            <h2 className="font-[family-name:var(--font-display)] text-4xl font-semibold text-foreground sm:text-5xl">
              What They&apos;re Saying
            </h2>
          </div>

          {reviewItems.length > 0 ? (
            <div className="flex gap-8 lg:gap-12">
              <div className="text-center">
                <p className="font-[family-name:var(--font-display)] text-5xl font-semibold text-foreground">
                  {data.ratingAverage.toFixed(1)}
                </p>
                <StarRatingDisplay rating={data.ratingAverage} className="mt-1 justify-center" />
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.reviewCount} {data.reviewCount === 1 ? "review" : "reviews"}
                </p>
              </div>
              <div className="w-40">
                <RatingSummaryBar reviews={reviewItems} />
              </div>
            </div>
          ) : null}
        </div>

        {reviewItems.length > 0 ? (
          <>
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true }}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {reviewItems.map((review) => (
                <motion.article
                  key={review._id}
                  variants={staggerItem}
                  className="space-y-4 rounded-[1.6rem] border border-border/50 bg-card/70 p-6 backdrop-blur-sm [box-shadow:var(--shadow-sm)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <StarRatingDisplay rating={review.rating} />
                    <time
                      dateTime={review.createdAt}
                      className="shrink-0 text-[10px] uppercase tracking-[0.1em] text-muted-foreground/50"
                    >
                      {formatDate(review.createdAt)}
                    </time>
                  </div>
                  <h4 className="font-[family-name:var(--font-display)] text-xl font-semibold leading-tight text-foreground">
                    {review.title}
                  </h4>
                  <p className="line-clamp-5 text-sm leading-relaxed text-muted-foreground">
                    {review.comment}
                  </p>
                </motion.article>
              ))}
            </motion.div>

            {(reviews?.pagination.totalPages ?? 1) > reviewPage ? (
              <div className="mt-8 text-center">
                <Button
                  variant="outline"
                  className="rounded-full border-border/60 px-8 text-[11px] uppercase tracking-[0.14em]"
                  onClick={() => setReviewPage((p) => p + 1)}
                >
                  Load more reviews
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-[1.8rem] border border-border/40 bg-card/50 px-8 py-14 text-center backdrop-blur-sm">
            <span className="font-[family-name:var(--font-display)] text-5xl text-[var(--color-brand-primary)]/15">
              {"\u2726"}
            </span>
            <p className="mt-4 font-[family-name:var(--font-display)] text-2xl text-foreground">
              No reviews yet
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Be the first to review this piece.
            </p>
          </div>
        )}
        {currentUser?.user ? (
          <motion.div
            variants={fadeUp}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className={`${glassPanelClass} mt-16 p-8`}
          >
            <div className="mb-8 space-y-1">
              <SectionLabel>Write a Review</SectionLabel>
              <h3 className="font-[family-name:var(--font-display)] text-4xl font-semibold text-foreground">
                Your Experience
              </h3>
              <p className="text-sm text-muted-foreground">
                Bought this piece? Tell others what you thought.
              </p>
            </div>

            <Form {...reviewForm}>
              <form
                className="space-y-6"
                onSubmit={reviewForm.handleSubmit(async (values) => {
                  await reviewMutation.mutateAsync(values);
                  reviewForm.reset({ rating: 5, title: "", comment: "" });
                  setHoverRating(0);
                })}
              >
                <FormField
                  control={reviewForm.control}
                  name="rating"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        Your Rating
                      </FormLabel>
                      <FormControl>
                        <StarRatingInput
                          value={field.value}
                          onChange={field.onChange}
                          hoverValue={hoverRating}
                          onHoverChange={setHoverRating}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={reviewForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        Review Title
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          placeholder={"Give your review a title\u2026"}
                          className="h-12 rounded-2xl border-border/60 bg-card/60"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={reviewForm.control}
                  name="comment"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                        Your Review
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          rows={5}
                          {...field}
                          placeholder="How was the quality? Did it fit as expected? What would you tell a friend?"
                          className="rounded-[1.4rem] border-border/60 bg-card/60 resize-none"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {reviewMutation.isError ? (
                  <p className="rounded-xl bg-destructive/10 px-4 py-3 text-sm text-destructive">
                    {getErrorMessage(
                      reviewMutation.error,
                      "We couldn't submit your review. Please try again."
                    )}
                  </p>
                ) : null}

                <AuthButtonMotion className="w-full" disabled={reviewMutation.isPending}>
                  <Button
                    type="submit"
                    className="h-12 w-full rounded-2xl text-sm font-medium uppercase tracking-[0.12em]"
                    disabled={reviewMutation.isPending}
                  >
                    {reviewMutation.isPending ? "Posting\u2026" : "Post Review"}
                  </Button>
                </AuthButtonMotion>
              </form>
            </Form>
          </motion.div>
        ) : (
          <div className="mt-12 rounded-[1.8rem] border border-border/50 bg-card/70 p-8 text-center backdrop-blur-sm">
            <div className="mx-auto max-w-sm space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border/60 bg-card/80 text-[var(--color-brand-primary)]">
                <UserCircle className="h-6 w-6" />
              </div>
              <div>
                <p className="font-[family-name:var(--font-display)] text-2xl text-foreground">
                  Have something to say?
                </p>
                <p className="mt-2 text-sm text-muted-foreground">
                  Sign in to leave a review.
                </p>
              </div>
              <Button asChild className="rounded-full px-8 text-[11px] uppercase tracking-[0.14em]">
                <Link to={ROUTES.login}>Sign In</Link>
              </Button>
            </div>
          </div>
        )}
      </section>
      {relatedProducts.length > 0 ? (
        <section className="border-t border-border/30 bg-[var(--color-surface-canvas-subtle)] px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 space-y-2">
              <SectionLabel>More Like This</SectionLabel>
              <h2 className="font-[family-name:var(--font-display)] text-4xl font-semibold text-foreground">
                More from {data.category}
              </h2>
            </div>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[var(--color-surface-canvas-subtle)] to-transparent" />
              <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[var(--color-surface-canvas-subtle)] to-transparent" />
              <div className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
                {relatedProducts.map((product, i) => (
                  <NewArrivalCard key={product.id} product={product} index={i} />
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {selectedVariant ? (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border/40 bg-[var(--color-surface-canvas)]/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Total</p>
              <p className="font-[family-name:var(--font-display)] text-xl font-semibold text-foreground">
                {effectivePrice !== null ? formatCurrency(effectivePrice / 100) : "\u2014"}
              </p>
            </div>
            <AuthButtonMotion className="flex-1" disabled={!selectedVariant.availability}>
              <Button
                className="h-12 w-full rounded-full text-xs uppercase tracking-[0.16em]"
                disabled={!selectedVariant.availability}
                onClick={() => {
                  if (effectivePrice === null) return;
                  addItem(
                    {
                      productId: data.id,
                      productSlug: data.slug,
                      productName: data.name,
                      variantId: selectedVariant.id,
                      sku: selectedVariant.sku,
                      size: selectedVariant.size || undefined,
                      color: selectedVariant.color || undefined,
                      unitPrice: effectivePrice / 100,
                      originalPrice:
                        selectedVariant.salePrice !== null &&
                        selectedVariant.salePrice !== undefined
                          ? selectedVariant.price / 100
                          : undefined,
                      currency: "INR",
                      maxStock: selectedVariant.availability ? 20 : 0,
                      imageUrl: selectedVariant.thumbnailUrl || undefined,
                    },
                    quantity
                  );
                  toast.success("Added to bag", `${data.name} added to your bag.`);
                }}
              >
                {selectedVariant.availability ? "Add to Bag" : "Sold Out"}
              </Button>
            </AuthButtonMotion>
          </div>
        </div>
      ) : null}
    </div>
  );
}
