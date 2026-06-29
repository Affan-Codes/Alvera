/**
 * Shared Tailwind class strings for the Aaysha Collections design system.
 * Import from here to guarantee visual consistency across all pages.
 */

/** The standard glass panel used on Product Page, Orders Page, and all elevated cards. */
export const glassPanelClass =
  'relative overflow-hidden rounded-[1.8rem] border border-border/60 bg-card/80 backdrop-blur [box-shadow:var(--shadow-md)] before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[var(--color-surface-overlay)]/50 before:to-transparent';

/** Smaller glass panel for nested cards (order detail sections, etc.). */
export const glassCardClass =
  'relative overflow-hidden rounded-[1.2rem] border border-border/40 bg-[var(--color-surface-elevated)]/60 backdrop-blur-sm';
