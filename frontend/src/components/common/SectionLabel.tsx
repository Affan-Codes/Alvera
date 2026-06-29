import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionLabelProps {
  children: ReactNode;
  className?: string;
  accent?: boolean;
}

export function SectionLabel({ children, className, accent = false }: SectionLabelProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.24em]",
        accent ? "text-[var(--color-brand-secondary)]" : "text-muted-foreground",
        className
      )}
    >
      <span
        className={cn(
          "h-px w-4",
          accent ? "bg-[var(--color-brand-secondary)]/50" : "bg-[var(--color-brand-primary)]/50"
        )}
      />
      {children}
    </span>
  );
}
