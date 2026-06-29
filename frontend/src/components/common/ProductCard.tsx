import { memo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import type { ProductListItem } from "@/types";
import { formatCurrency } from "@/utils/format";

const overlayVariants = {
  rest: { opacity: 0, y: 8 },
  hover: { opacity: 1, y: 0 },
} as const;

function PriceDisplay({
  priceRange,
  hasDiscount,
}: {
  priceRange: { min: number; max: number };
  hasDiscount: boolean;
}) {
  const min = formatCurrency(priceRange.min / 100);
  const max = formatCurrency(priceRange.max / 100);
  const rangeStr = priceRange.min === priceRange.max ? min : `${min} \u2013 ${max}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-foreground">{rangeStr}</span>
      {hasDiscount ? (
        <span className="rounded-full bg-[var(--color-brand-secondary-subtle)] px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--color-brand-secondary)]">
          Sale
        </span>
      ) : null}
    </div>
  );
}

export const ProductCard = memo(function ProductCard({
  product,
  index,
}: {
  product: ProductListItem;
  index: number;
}) {
  const [hasImageError, setHasImageError] = useState(false);
  const navigate = useNavigate();
  const showImage = Boolean(product.representativeThumbnail) && !hasImageError;

  return (
    <motion.article
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{
        duration: 0.5,
        delay: Math.min(index * 0.05, 0.3),
        ease: [0.25, 0.46, 0.45, 0.94],
      }}
      whileHover="hover"
      className="group"
    >
      <div className="block space-y-3">
        {/* Image container */}
        <div className="relative aspect-[3/4] overflow-hidden rounded-[1.4rem] bg-[var(--color-surface-elevated)]">
          {showImage ? (
            <motion.img
              src={product.representativeThumbnail}
              alt={product.name}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={() => setHasImageError(true)}
              variants={{ rest: { scale: 1 }, hover: { scale: 1.07 } }}
              transition={{ duration: 0.75, ease: [0.25, 0.46, 0.45, 0.94] }}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--color-surface-elevated)]">
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "radial-gradient(circle at 50% 40%, var(--color-auth-orb-brand), transparent 65%)",
                }}
              />
              <span className="font-[family-name:var(--font-display)] text-4xl text-[var(--color-brand-primary)]/20">
                {"\u2726"}
              </span>
              <span className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground/50">
                Image pending
              </span>
            </div>
          )}

          {/* Sale badge */}
          {product.hasDiscount && product.availability ? (
            <span className="absolute left-3 top-3 rounded-full bg-[var(--color-brand-secondary)] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--color-text-primary-on-brand)]">
              Sale
            </span>
          ) : null}

          {/* Sold out overlay */}
          {!product.availability ? (
            <div className="absolute inset-0 flex items-center justify-center rounded-[1.4rem] bg-[var(--color-surface-canvas)]/65 backdrop-blur-[4px]">
              <span className="rounded-full border border-border/70 bg-card/85 px-4 py-1.5 text-[10px] uppercase tracking-[0.22em] text-muted-foreground backdrop-blur-sm">
                Sold Out
              </span>
            </div>
          ) : null}

          {/* Quick add button - only for available products */}
          {product.availability ? (
            <motion.button
              type="button"
              aria-label={`Quick add ${product.name} to bag`}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                navigate(`/products/${product.slug}?quickAdd=true`);
              }}
              variants={{ rest: { opacity: 0, scale: 0.8 }, hover: { opacity: 1, scale: 1 } }}
              transition={{ duration: 0.2 }}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-border/60 bg-card/80 backdrop-blur-sm transition-colors hover:border-[var(--color-brand-primary)]/60 hover:bg-[var(--color-brand-primary-subtle)]"
            >
              <ShoppingBag className="h-3.5 w-3.5 text-foreground transition-colors group-hover:text-[var(--color-brand-primary)]" />
            </motion.button>
          ) : null}

          {/* Hover CTA overlay */}
          {product.availability ? (
            <Link to={`/products/${product.slug}`} className="absolute inset-0">
              <motion.div
                variants={overlayVariants}
                transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
                className="absolute inset-x-3 bottom-3 rounded-xl border border-[var(--color-brand-primary)]/30 bg-card/90 py-2.5 text-center text-[10px] uppercase tracking-[0.2em] text-foreground backdrop-blur-md"
              >
                {"View Details \u2192"}
              </motion.div>
            </Link>
          ) : null}
        </div>

        {/* Info */}
        <Link to={`/products/${product.slug}`} className="block space-y-1 px-0.5">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            <span className="h-1 w-1 rounded-full bg-[var(--color-brand-primary)]/50" />
            {product.category}
          </p>
          <h3 className="line-clamp-2 font-[family-name:var(--font-display)] text-lg leading-tight text-foreground transition-colors duration-200 group-hover:text-[var(--color-brand-primary)]">
            {product.name}
          </h3>
          <PriceDisplay priceRange={product.priceRange} hasDiscount={product.hasDiscount} />
        </Link>
      </div>
    </motion.article>
  );
});
