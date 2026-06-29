import { AnimatePresence, motion } from "framer-motion";
import { ShieldCheck, Truck, RotateCcw } from "lucide-react";
import { AUTH_EASE, AUTH_TRANSITION_SLOW } from "@/utils/motion";

type BrandContext = {
  headline: string;
  subtext: string;
};

interface AuthBrandPanelProps {
  pathname: string;
}

const BRAND_CONTEXT_BY_PATHNAME: Record<string, BrandContext> = {
  "/login": {
    headline: "Welcome back.",
    subtext: "Your style is waiting.",
  },
  "/login/otp": {
    headline: "Sign in with your phone.",
    subtext: "Quick, secure, no password needed.",
  },
  "/register": {
    headline: "Welcome to Aaysha.",
    subtext: "Your style, your story.",
  },
  "/request-password-reset": {
    headline: "Locked out?",
    subtext: "We'll get you back in.",
  },
  "/reset-password": {
    headline: "New password.",
    subtext: "Make it something you'll remember.",
  },
  "/verify-email/pending": {
    headline: "Almost there.",
    subtext: "One tap and you're in.",
  },
  "/verify-account": {
    headline: "Let's get you set up.",
    subtext: "Verify your details and start shopping.",
  },
  "/verify-phone": {
    headline: "Add your number.",
    subtext: "Stay updated on every order.",
  },
};

const DEFAULT_BRAND_CONTEXT: BrandContext = {
  headline: "Aaysha Collections.",
  subtext: "Bold fashion, delivered.",
};

const TRUST_BADGES = [
  { icon: ShieldCheck, label: "Safe Payments" },
  { icon: Truck, label: "Fast Delivery" },
  { icon: RotateCcw, label: "Easy Returns" },
] as const;

export function AuthBrandPanel({ pathname }: AuthBrandPanelProps) {
  const context = BRAND_CONTEXT_BY_PATHNAME[pathname] ?? DEFAULT_BRAND_CONTEXT;

  return (
    <section className="relative hidden h-screen overflow-hidden border-r border-[var(--color-auth-panel-border)] bg-[var(--color-auth-panel-bg)] px-12 py-14 lg:sticky lg:top-0 lg:flex lg:flex-col lg:justify-between xl:px-16 xl:py-16">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 20% 30%, var(--color-auth-orb-brand), transparent 55%), radial-gradient(circle at 80% 75%, var(--color-auth-orb-accent), transparent 50%)",
        }}
      />

      <div className="relative space-y-8">
        <span className="inline-flex w-fit rounded-full border border-border/70 bg-card/75 px-4 py-1.5 text-[11px] tracking-[0.22em] text-muted-foreground">
          AAYSHA COLLECTIONS
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ ...AUTH_TRANSITION_SLOW, ease: AUTH_EASE }}
            className="space-y-4"
          >
            <h1 className="max-w-lg font-[family-name:var(--font-display)] text-[3.1rem] leading-[0.94] font-semibold text-foreground">
              {context.headline}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">
              {context.subtext}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="relative space-y-3">
        <div className="rounded-2xl border border-border/70 bg-card/75 p-4">
          <p className="text-[11px] tracking-[0.18em] text-muted-foreground uppercase">
            Your Account
          </p>
          <p className="mt-2 text-sm leading-relaxed text-foreground">
            Save your details, track your orders, and shop even faster next time.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {TRUST_BADGES.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card/80 px-3 py-3"
            >
              <Icon className="h-4 w-4 text-[var(--color-brand-primary)]" aria-hidden="true" />
              <span className="text-center text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                {label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
