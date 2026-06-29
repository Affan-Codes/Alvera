import type { ReactNode } from "react";
import { Link } from "react-router";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AUTH_EASE } from "@/utils/motion";

interface StatusAction {
  label: string;
  to: string;
}

interface AuthStatusScreenProps {
  icon: ReactNode;
  title: string;
  description: string;
  tone?: "default" | "success" | "error";
  primaryAction?: StatusAction;
  secondaryAction?: StatusAction;
  className?: string;
}

const toneClassMap: Record<NonNullable<AuthStatusScreenProps["tone"]>, string> = {
  default: "bg-primary/12 text-[var(--color-brand-primary)]",
  success: "bg-[var(--color-state-success-subtle)] text-[var(--color-state-success)]",
  error: "bg-destructive/14 text-destructive",
};

export function AuthStatusScreen({
  icon,
  title,
  description,
  tone = "default",
  primaryAction,
  secondaryAction,
  className,
}: AuthStatusScreenProps) {
  return (
    <motion.section
      className={cn("space-y-6 text-center", className)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: AUTH_EASE }}
    >
      <motion.span
        className={cn(
          "mx-auto inline-flex h-14 w-14 items-center justify-center rounded-full",
          toneClassMap[tone]
        )}
        animate={{ y: [0, -2, 0] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      >
        {icon}
      </motion.span>
      <div className="space-y-2">
        <h1 className="text-3xl leading-[1.02] font-semibold text-foreground">{title}</h1>
        <p className="mx-auto max-w-[36ch] text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {primaryAction || secondaryAction ? (
        <div className="space-y-3">
          {primaryAction ? (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.99 }} transition={{ duration: 0.2 }}>
              <Button asChild className="h-11 w-full">
                <Link to={primaryAction.to}>{primaryAction.label}</Link>
              </Button>
            </motion.div>
          ) : null}
          {secondaryAction ? (
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.99 }} transition={{ duration: 0.2 }}>
              <Button asChild variant="outline" className="h-11 w-full">
                <Link to={secondaryAction.to}>{secondaryAction.label}</Link>
              </Button>
            </motion.div>
          ) : null}
        </div>
      ) : null}
    </motion.section>
  );
}
