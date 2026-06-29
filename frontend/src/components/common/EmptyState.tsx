import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { AUTH_EASE } from "@/utils/motion";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: EmptyStateProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: AUTH_EASE }}
      className="relative overflow-hidden rounded-[2rem] border border-border/50 bg-card/70 px-8 py-16 text-center backdrop-blur [box-shadow:var(--shadow-sm)]"
    >
      {/* Atmospheric glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 30%, var(--color-auth-orb-brand), transparent 60%)",
        }}
      />
      <div className="relative space-y-4">
        {icon ? (
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-border/60 bg-card/80 text-[var(--color-brand-primary)]">
            {icon}
          </div>
        ) : (
          <div className="mx-auto h-px w-12 bg-[var(--color-brand-primary)]/40" />
        )}
        <div className="space-y-2">
          <h3 className="font-[family-name:var(--font-display)] text-3xl font-semibold text-foreground">
            {title}
          </h3>
          <p className="mx-auto max-w-sm text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
        {actionLabel && onAction ? (
          <div className="pt-2">
            <Button
              onClick={onAction}
              className="rounded-full px-6 text-[11px] uppercase tracking-[0.16em]"
            >
              {actionLabel}
            </Button>
          </div>
        ) : null}
      </div>
    </motion.section>
  );
}
