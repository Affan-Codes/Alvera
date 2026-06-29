import { useState } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import type { ProductListItem } from "@/types";
import { formatPriceRange } from "@/utils/format";
import { cn } from "@/lib/utils";

export function NewArrivalCard({
  product,
  index,
  className,
}: {
  product: ProductListItem;
  index: number;
  className?: string;
}) {
  const [hasImageError, setHasImageError] = useState(false);
  const showImage = Boolean(product.representativeThumbnail) && !hasImageError;

  return (
    <motion.article
      className={cn(
        "group relative w-[240px] shrink-0 cursor-pointer snap-start sm:w-[280px]",
        className
      )}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.45, delay: Math.min(index * 0.07, 0.28), ease: [0.4, 0, 0.2, 1] }}
      whileHover="hover"
    >
      <Link to={`/products/${product.slug}`} className="block">
        {/* Image */}
        <div className="relative aspect-[3/4] overflow-hidden rounded-[1.6rem] bg-[var(--color-surface-elevated)]">
          {showImage ? (
            <motion.img
              src={product.representativeThumbnail}
              alt={product.name}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={() => setHasImageError(true)}
              variants={{
                rest: { scale: 1 },
                hover: { scale: 1.05 },
              }}
              transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--color-surface-elevated)]">
              <div className="h-px w-10 bg-[var(--color-brand-primary)]/30" />
              <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/60">
                Image pending
              </span>
            </div>
          )}

          {/* Gradient for text legibility */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(to top, oklch(0.06 0.01 30 / 0.90) 0%, oklch(0.06 0.01 30 / 0.35) 55%, transparent 100%)",
            }}
          />

          {/* Sale badge */}
          {product.hasDiscount && product.availability ? (
            <span className="absolute left-3 top-3 rounded-full bg-[var(--color-brand-secondary)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.16em] text-foreground">
              Sale
            </span>
          ) : null}

          {/* Sold out */}
          {!product.availability ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-[1.6rem] bg-[var(--color-surface-canvas)]/60 backdrop-blur-[3px]">
              <span className="rounded-full border border-border/60 bg-card/80 px-4 py-1.5 text-[10px] uppercase tracking-[0.2em] text-muted-foreground backdrop-blur-sm">
                Sold Out
              </span>
            </div>
          ) : null}

          {/* Bottom text overlay */}
          <div className="absolute inset-x-0 bottom-0 space-y-1 p-4">
            <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--color-surface-canvas)]/60">
              {product.category}
            </p>
            <h3 className="line-clamp-2 font-[family-name:var(--font-display)] text-lg leading-snug text-[var(--color-surface-canvas)]">
              {product.name}
            </h3>
            <p className="text-sm font-medium text-[var(--color-surface-canvas)]/90">
              {formatPriceRange(product.priceRange)}
            </p>
          </div>

          {/* Hover arrow */}
          <motion.div
            variants={{
              rest: { opacity: 0, scale: 0.8 },
              hover: { opacity: 1, scale: 1 },
            }}
            transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--color-surface-canvas)]/10 backdrop-blur-sm"
          >
            <ArrowUpRight className="h-4 w-4 text-[var(--color-surface-canvas)]" />
          </motion.div>
        </div>
      </Link>
    </motion.article>
  );
}
