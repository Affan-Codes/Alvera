import { motion } from "framer-motion";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { STORE_EASE } from "@/utils/motion";

interface EmptyCartProps {
  onBrowse: () => void;
}

export function EmptyCart({ onBrowse }: EmptyCartProps) {
  return (
    <div className="relative overflow-hidden py-24 text-center">
      {/* Atmospheric glow */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className="h-64 w-64 rounded-full blur-3xl"
          style={{ background: "var(--color-brand-primary-subtle)" }}
        />
      </div>

      <div className="relative space-y-8">
        {/* Icon */}
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5, ease: STORE_EASE }}
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-full
                     border-2 border-[var(--color-brand-primary)]/20
                     bg-[var(--color-brand-primary-subtle)]"
        >
          <ShoppingBag className="h-8 w-8 text-[var(--color-brand-primary)]/50" />
        </motion.div>

        {/* Text */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.12, ease: STORE_EASE }}
          className="space-y-3"
        >
          <h2 className="font-[family-name:var(--font-display)] text-4xl font-semibold text-foreground">
            Your bag awaits
          </h2>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">
            Add a piece from the new collection to begin your order.
          </p>
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.22, ease: STORE_EASE }}
        >
          <Button
            onClick={onBrowse}
            className="rounded-full px-8 text-[11px] font-medium uppercase tracking-[0.18em]"
          >
            Explore the Collection
          </Button>
        </motion.div>
      </div>
    </div>
  );
}
