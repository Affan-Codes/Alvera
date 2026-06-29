import { AnimatePresence, motion } from "framer-motion";
import { CircleAlert } from "lucide-react";
import { AUTH_TRANSITION } from "@/utils/motion";

interface AuthErrorBannerProps {
  error: string | null;
  title?: string;
}

export function AuthErrorBanner({ error, title = "Something went wrong" }: AuthErrorBannerProps) {
  const message = error?.trim() ?? "";

  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.div
          initial={{ opacity: 0, height: 0, marginBottom: 0 }}
          animate={{ opacity: 1, height: "auto", marginBottom: 8 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={AUTH_TRANSITION}
          className="overflow-hidden"
        >
          <div className="rounded-xl border border-[var(--color-border-error)] bg-[var(--color-state-error-subtle)] px-4 py-3">
            <div className="flex items-start gap-2.5">
              <CircleAlert className="mt-0.5 h-4 w-4 text-[var(--color-state-error)]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--color-state-error)]">{title}</p>
                <p className="text-sm text-[var(--color-state-error)]">{message}</p>
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
