import { useRef, useState } from "react";
import { Link } from "react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowRight,
  Package,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";
import { EmptyState } from "@/components/common/EmptyState";
import { NewArrivalCard } from "@/components/common/NewArrivalCard";
import { PageSkeleton } from "@/components/common/PageSkeleton";
import { ProductCard } from "@/components/common/ProductCard";
import { SectionLabel } from "@/components/common/SectionLabel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/useDebounce";
import { useProductsQuery } from "@/hooks/queries/useCatalogQueries";
import { usePageMeta } from "@/hooks/usePageMeta";
import { formatPriceRange } from "@/utils/format";
import { fadeUp, staggerContainer, staggerItem } from "@/utils/motion";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

const MARQUEE_ITEMS = [
  "New Arrivals",
  "Ethnic Wear",
  "Kurtas",
  "Sale",
  "Festive",
  "Soft Luxury",
  "Handcrafted",
  "Limited Edition",
] as const;

function SectionHeading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <h2
      className={`font-[family-name:var(--font-display)] text-4xl font-semibold leading-[0.92] text-foreground sm:text-5xl lg:text-6xl ${className ?? ""}`}
    >
      {children}
    </h2>
  );
}

export default function HomePage() {
  usePageMeta(
    "Collection",
    "Curated Indian women's fashion \u2014 where editorial proportion meets artisan craft and the softer luxury of intention."
  );

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | undefined>(undefined);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const debouncedSearch = useDebounce(search, 280);
  const debouncedMinPrice = useDebounce(minPrice, 400);
  const debouncedMaxPrice = useDebounce(maxPrice, 400);
  const activeSearch = debouncedSearch.trim();

  const browseAllRef = useRef<HTMLElement>(null);
  const newArrivalsRef = useRef<HTMLElement>(null);

  const minPriceValue = Number.parseFloat(debouncedMinPrice);
  const maxPriceValue = Number.parseFloat(debouncedMaxPrice);
  const minPriceParam = Number.isFinite(minPriceValue)
    ? Math.max(0, Math.round(minPriceValue * 100))
    : undefined;
  const maxPriceParam = Number.isFinite(maxPriceValue)
    ? Math.max(0, Math.round(maxPriceValue * 100))
    : undefined;

  const { data, isLoading, isError } = useProductsQuery({
    category: selectedCategory,
    q: activeSearch || undefined,
    minPrice: minPriceParam,
    maxPrice: maxPriceParam,
    limit: 24,
    page: 1,
  });

  const products = data?.items ?? [];
  const newArrivals = products.slice(0, 6);
  const featuredProducts = products.length >= 7 ? products.slice(6, 10) : [];

  const categories = Array.from(new Set(products.map((product) => product.category))).sort();

  const categoryCounts = products.reduce<Record<string, number>>((counts, product) => {
    counts[product.category] = (counts[product.category] ?? 0) + 1;
    return counts;
  }, {});
  const filtered = products;
  const scrollTo = (el: HTMLElement | null) =>
    el?.scrollIntoView({ behavior: "smooth", block: "start" });

  if (isLoading && !data) return <PageSkeleton variant="home" />;

  if (isError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8">
        <EmptyState
          title="Something went wrong"
          description="We couldn't load the collection. Refresh to try again."
        />
      </div>
    );
  }

  return (
    <div className="relative">
      {/* HERO */}
      <motion.section
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="relative overflow-hidden border-b border-border/40 px-4 py-20 sm:px-6 lg:min-h-[85vh] lg:px-8 lg:py-0"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 8% 18%, var(--color-auth-orb-brand), transparent 52%),
              radial-gradient(ellipse at 88% 80%, var(--color-auth-orb-accent), transparent 48%),
              radial-gradient(ellipse at 55% 50%, var(--color-brand-secondary-subtle), transparent 60%)
            `,
          }}
        />

        <div className="pointer-events-none absolute left-[10%] top-0 hidden h-full w-px bg-gradient-to-b from-transparent via-border/40 to-transparent lg:block" />
        <div className="pointer-events-none absolute right-[10%] top-0 hidden h-full w-px bg-gradient-to-b from-transparent via-border/30 to-transparent lg:block" />

        <div className="relative mx-auto flex max-w-7xl flex-col justify-center lg:min-h-[85vh] md:mt-2">
          <motion.div variants={staggerItem}>
            <span className="inline-flex items-center gap-2.5 rounded-full border border-border/60 bg-card/60 px-4 py-1.5 text-[10px] uppercase tracking-[0.26em] text-muted-foreground backdrop-blur-sm">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-brand-primary)]" />
              New Season {"\u2014"} SS 2025
            </span>
          </motion.div>

          <motion.div variants={staggerItem} className="mt-10">
            <h1 className="font-[family-name:var(--font-display)] text-[4.2rem] font-semibold leading-[0.86] text-foreground sm:text-[6rem] lg:text-[8rem]">
              Dressed in
              <br />
              <span className="text-[var(--color-brand-primary)] italic">quiet luxury.</span>
            </h1>
          </motion.div>

          <motion.p
            variants={staggerItem}
            className="mt-7 max-w-lg text-sm leading-[1.85] text-muted-foreground sm:text-base"
          >
            Indian women&apos;s fashion, made with restraint. Pieces that fit your life and outlast the
            season.
          </motion.p>

          <motion.div variants={staggerItem} className="mt-10 flex flex-wrap gap-4">
            <AuthButtonMotion>
              <Button
                className="h-12 rounded-full px-8 text-[11px] uppercase tracking-[0.2em]"
                onClick={() => scrollTo(browseAllRef.current)}
              >
                Shop the Collection
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            </AuthButtonMotion>
            <AuthButtonMotion>
              <Button
                variant="outline"
                className="h-12 rounded-full border-border/60 bg-card/50 px-8 text-[11px] uppercase tracking-[0.2em] backdrop-blur-sm"
                onClick={() => scrollTo(newArrivalsRef.current)}
              >
                New In
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </AuthButtonMotion>
          </motion.div>

          <motion.div variants={staggerItem} className="mt-12">
            <div className="flex items-center gap-5">
              <div className="h-px w-14 bg-gradient-to-r from-[var(--color-brand-primary)]/50 to-transparent" />
              <span className="font-[family-name:var(--font-display)] text-base italic text-muted-foreground/50">
                Made in India. Worn everywhere.
              </span>
              <div className="h-px flex-1 bg-gradient-to-r from-[var(--color-brand-primary)]/15 to-transparent" />
            </div>
          </motion.div>

          <motion.div variants={staggerItem} className="mt-14 flex items-center gap-4">
            <div className="h-px flex-1 bg-gradient-to-r from-border/50 to-transparent" />
            <span className="font-[family-name:var(--font-display)] text-xl text-[var(--color-brand-primary)]/40">
              {"\u2726"}
            </span>
          </motion.div>
        </div>
      </motion.section>

      {/* MARQUEE */}
      <div className="overflow-hidden border-y border-border/30 bg-[var(--color-surface-canvas-subtle)]/60 py-3">
        <div className="flex animate-[marquee_32s_linear_infinite] whitespace-nowrap">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span
              key={`${item}-${i}`}
              className="mx-8 text-[10px] uppercase tracking-[0.26em] text-muted-foreground/60"
            >
              {"\u2726\u2002"}
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* NEW ARRIVALS */}
      {newArrivals.length > 0 ? (
        <motion.section
          ref={newArrivalsRef}
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-80px" }}
          className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
        >
          <div className="mb-10 flex items-end justify-between gap-4">
            <div className="space-y-2">
              <SectionLabel>New In</SectionLabel>
              <SectionHeading>Just Arrived</SectionHeading>
            </div>
            <button
              type="button"
              onClick={() => scrollTo(browseAllRef.current)}
              className="group inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-[var(--color-brand-primary)]"
            >
              {"See all \u2192"}
            </button>
          </div>

          <div className="relative">
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8 bg-gradient-to-r from-[var(--color-surface-canvas)] to-transparent" />
            <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-[var(--color-surface-canvas)] to-transparent" />
            <div className="scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4">
              {newArrivals.map((product, i) => (
                <NewArrivalCard key={product.id} product={product} index={i} />
              ))}
            </div>
          </div>
        </motion.section>
      ) : null}

      {/* THE EDIT */}
      {featuredProducts.length > 0 ? (
        <section className="border-y border-border/30 bg-[var(--color-surface-canvas-subtle)] px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="mb-16 space-y-2">
              <SectionLabel>The Season&apos;s Best</SectionLabel>
              <SectionHeading>Picked for You</SectionHeading>
            </div>

            <div className="space-y-24">
              {featuredProducts.map((product, i) => (
                <motion.div
                  key={product.id}
                  className={cn(
                    "grid items-start gap-8 lg:gap-24",
                    i % 2 === 0
                      ? "grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]"
                      : "grid-cols-1 lg:grid-cols-[0.85fr_1.15fr]"
                  )}
                  variants={fadeUp}
                  initial="hidden"
                  whileInView="visible"
                  viewport={{ once: true, margin: "-60px" }}
                >
                  <Link
                    to={`/products/${product.slug}`}
                    className={cn(
                      "group relative aspect-[4/5] max-h-[65vh] overflow-hidden rounded-[2.5rem] bg-[var(--color-surface-elevated)] lg:max-h-none",
                      i % 2 !== 0 && "lg:order-2"
                    )}
                  >
                    {product.representativeThumbnail ? (
                      <img
                        src={product.representativeThumbnail}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--color-surface-elevated)]">
                        <span className="font-[family-name:var(--font-display)] text-6xl text-[var(--color-brand-primary)]/15">
                          {"\u2726"}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 rounded-[2.5rem] ring-1 ring-inset ring-[var(--color-surface-canvas)]/20" />
                  </Link>

                  <div className={`space-y-8 ${i % 2 !== 0 ? "lg:order-1" : ""}`}>
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] uppercase tracking-[0.28em] text-[var(--color-brand-primary)]">
                          {product.category}
                        </span>
                        <div className="h-px w-8 bg-[var(--color-brand-primary)]/30" />
                      </div>
                      <h3 className="font-[family-name:var(--font-display)] text-4xl font-semibold leading-[0.92] text-foreground lg:text-5xl">
                        {product.name}
                      </h3>
                    </div>

                    <div>
                      <p className="font-[family-name:var(--font-display)] text-3xl font-medium text-foreground">
                        {formatPriceRange(product.priceRange)}
                      </p>
                      {product.hasDiscount ? (
                        <p className="mt-1 text-[11px] uppercase tracking-[0.16em] text-[var(--color-brand-secondary)]">
                          Sale
                        </p>
                      ) : null}
                    </div>

                    {!product.availability ? (
                      <p className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground/60">
                        Sold Out
                      </p>
                    ) : null}

                    <Link
                      to={`/products/${product.slug}`}
                      className="group inline-flex items-center gap-2.5 text-xs uppercase tracking-[0.18em] text-foreground transition-all hover:text-[var(--color-brand-primary)] hover:gap-4"
                    >
                      <span className="border-b border-current pb-0.5">Explore this piece</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* CATEGORY DISCOVERY */}
      {categories.length > 0 ? (
        <motion.section
          variants={fadeUp}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-40px" }}
          className="border-y border-border/30 bg-[var(--color-surface-canvas-subtle)] px-4 py-16 sm:px-6 lg:px-8"
        >
          <div className="mx-auto max-w-7xl space-y-10">
            <div className="space-y-2">
              <SectionLabel>Shop by Style</SectionLabel>
              <SectionHeading>
                Every occasion, <span className="italic text-[var(--color-brand-primary)]">covered.</span>
              </SectionHeading>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {categories.map((cat, i) => {
                const count = categoryCounts[cat] ?? 0;
                const isSelected = selectedCategory === cat;
                return (
                  <motion.button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory((c) => (c === cat ? undefined : cat));
                      scrollTo(browseAllRef.current);
                    }}
                    whileHover={{ y: -3 }}
                    whileTap={{ scale: 0.98 }}
                    className={`group relative overflow-hidden rounded-[1.6rem] border p-6 text-left transition-all duration-200 [box-shadow:var(--shadow-sm)] ${
                      isSelected
                        ? "border-[var(--color-brand-primary)]/60 bg-[var(--color-brand-primary-subtle)]"
                        : "border-border/50 bg-card/60 hover:border-[var(--color-brand-primary)]/30 hover:bg-card/80"
                    }`}
                  >
                    <div
                      className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-3xl"
                      style={{
                        background: "var(--color-auth-orb-brand)",
                        opacity: isSelected ? 1 : 0.5,
                      }}
                    />
                    <div className="relative space-y-4">
                      <div className="flex items-start justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--color-brand-primary)]">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        {count > 0 ? (
                          <span className="rounded-full border border-border/60 bg-card/80 px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] text-muted-foreground">
                            {count} {count === 1 ? "piece" : "pieces"}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-foreground">
                        {cat}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-muted-foreground transition-colors group-hover:text-[var(--color-brand-primary)]">
                        {"Shop \u2192"}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        </motion.section>
      ) : null}

      {/* BROWSE ALL */}
      <section ref={browseAllRef} className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="sticky top-[5rem] z-20 -mx-4 border-y border-border/30 bg-[var(--color-surface-canvas)]/92 px-4 py-4 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-0.5">
                <SectionLabel>{selectedCategory ? selectedCategory : "All Pieces"}</SectionLabel>
                <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-foreground sm:text-4xl">
                  {selectedCategory ?? "The Full Edit"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {filtered.length} {filtered.length === 1 ? "piece" : "pieces"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="catalog-search-input"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={"Search pieces\u2026"}
                    className="h-10 w-48 rounded-full border-border/60 bg-card/70 pl-9 pr-9 text-sm sm:w-56"
                  />
                  <AnimatePresence>
                    {search ? (
                      <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.15 }}
                        type="button"
                        onClick={() => setSearch("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                        aria-label="Clear search"
                      >
                        <X className="h-3.5 w-3.5" />
                      </motion.button>
                    ) : null}
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    placeholder={"\u20B9 Min"}
                    inputMode="numeric"
                    className="h-8 w-20 border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-0"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    placeholder={"\u20B9 Max"}
                    inputMode="numeric"
                    className="h-8 w-20 border-0 bg-transparent px-2 text-xs shadow-none focus-visible:ring-0"
                  />
                </div>

                {selectedCategory ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="shrink-0 rounded-full border-border/60 text-xs"
                    onClick={() => setSelectedCategory(undefined)}
                  >
                    Clear
                    <X className="h-3 w-3" />
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No matches"
              description={
                activeSearch
                  ? `Nothing matched "${activeSearch}". Try a different search.`
                  : "No pieces in this category yet."
              }
              actionLabel="Clear all"
              onAction={() => {
                setSearch("");
                setSelectedCategory(undefined);
                setMinPrice("");
                setMaxPrice("");
              }}
              icon={<Package className="h-5 w-5" />}
            />
          ) : (
            <motion.div
              layout
              className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-4"
            >
              <AnimatePresence mode="popLayout">
                {filtered.map((product, i) => (
                  <ProductCard key={product.id} product={product} index={i} />
                ))}
              </AnimatePresence>
            </motion.div>
          )}

          {(data?.pagination.totalPages ?? 1) > 1 ? (
            <p className="pt-4 text-center text-xs text-muted-foreground">
              Showing {products.length} of {data?.pagination.total ?? 0} pieces
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}




