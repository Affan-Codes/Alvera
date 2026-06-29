import type { ReactNode } from "react";
import { Link, useLocation } from "react-router";
import { ArrowLeft } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { ROUTES } from "@/utils/constants";
import { cn } from "@/lib/utils";
import { AuthBrandPanel } from "@/components/auth/AuthBrandPanel";
import { AuthMobileBrand } from "@/components/auth/AuthMobileBrand";
import { AUTH_TRANSITION } from "@/utils/motion";

interface AuthLayoutProps {
  children: ReactNode;
  showBackLink?: boolean;
  className?: string;
}

export function AuthLayout({ children, showBackLink = true, className }: AuthLayoutProps) {
  const location = useLocation();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--color-surface-canvas)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_10%_18%,var(--color-auth-orb-brand),transparent_40%),radial-gradient(circle_at_90%_86%,var(--color-auth-orb-accent),transparent_42%)]" />
      <div className="relative mx-auto grid min-h-screen w-full max-w-[1400px] lg:grid-cols-[minmax(500px,0.95fr)_1fr]">
        <AuthBrandPanel pathname={location.pathname} />

        <section className="h-screen overflow-y-auto overscroll-contain px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
          <div className="mx-auto flex min-h-full w-full max-w-xl items-center py-2">
            <div className={cn("w-full space-y-5", className)}>
              <AuthMobileBrand />
              {showBackLink ? (
                <Link
                  to={ROUTES.home}
                  className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground hover:underline underline-offset-4"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to store
                </Link>
              ) : null}
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${location.pathname}${location.search}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={AUTH_TRANSITION}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
