import { Link } from "react-router";
import { Facebook, Instagram, Youtube } from "lucide-react";
import { ROUTES } from "@/utils/constants";

function PinterestIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738a.36.36 0 0 1 .083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z" />
    </svg>
  );
}

const SOCIAL_LINKS = [
  { href: "https://instagram.com/aayshacollections", label: "Instagram", Icon: Instagram },
  { href: "https://pinterest.com/aayshacollections", label: "Pinterest", Icon: PinterestIcon },
  { href: "https://facebook.com/aayshacollections", label: "Facebook", Icon: Facebook },
  { href: "https://youtube.com/@aayshacollections", label: "YouTube", Icon: Youtube },
] as const;

const NAV_LINKS = [
  { to: ROUTES.home, label: "Collection" },
  { to: ROUTES.cart, label: "Cart" },
  { to: ROUTES.orders, label: "Orders" },
  { to: ROUTES.profile, label: "Profile" },
] as const;

export function AppFooter() {
  return (
    <footer className="border-t border-border/60 bg-[var(--color-surface-canvas-subtle)]">
      <div className="flex items-center">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[var(--color-brand-primary)]/20 to-transparent" />
      </div>

      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="space-y-4">
            <Link
              to={ROUTES.home}
              className="inline-block font-[family-name:var(--font-display)] text-2xl font-semibold leading-none tracking-tight text-foreground transition-opacity hover:opacity-80"
            >
              Aaysha<span className="text-[var(--color-brand-primary)]">&thinsp;Collections</span>
            </Link>
            <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
              Indian women&apos;s fashion &mdash; crafted with intention, worn with ease.
            </p>
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted-foreground/60">
              {"\u2726"} Made in India
            </p>
          </div>

          <div className="space-y-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground/70">
              Navigate
            </p>
            <nav className="flex flex-col gap-3">
              {NAV_LINKS.map(({ to, label }) => (
                <Link
                  key={to}
                  to={to}
                  className="text-sm text-muted-foreground transition-colors hover:text-[var(--color-brand-primary)]"
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-4">
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground/70">
              Follow Us
            </p>
            <div className="hidden grid-cols-2 gap-2 md:grid">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  title={label}
                  className="group flex flex-col items-center gap-1.5 rounded-xl border border-border/50 bg-card/60 px-3 py-3 text-muted-foreground transition-all hover:border-[var(--color-brand-primary)]/30 hover:bg-[var(--color-brand-primary-subtle)] hover:text-[var(--color-brand-primary)]"
                >
                  <Icon className="h-4 w-4" />
                  <span className="text-[9px] uppercase tracking-[0.14em]">{label}</span>
                </a>
              ))}
            </div>
            <div className="flex flex-col gap-3 md:hidden">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a
                  key={href}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="group inline-flex items-center gap-3 text-sm text-muted-foreground transition-colors hover:text-[var(--color-brand-primary)]"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card/60 transition-all group-hover:border-[var(--color-brand-primary)]/40 group-hover:bg-[var(--color-brand-primary-subtle)]">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {label}
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border/40 pt-6 sm:flex-row">
          <p className="text-xs text-muted-foreground/70">
            &copy; {new Date().getFullYear()} Aaysha Collections. All rights reserved.
          </p>
          <div className="flex items-center gap-5 text-xs text-muted-foreground/60">
            <span className="cursor-default transition-colors hover:text-muted-foreground">
              Privacy Policy
            </span>
            <span className="cursor-default transition-colors hover:text-muted-foreground">
              Terms of Service
            </span>
            <span className="cursor-default transition-colors hover:text-muted-foreground">
              Returns
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
