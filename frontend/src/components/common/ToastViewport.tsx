import type { ComponentType } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { useUiStore, type ToastMessage, type ToastTone } from "@/state/ui.store";
import { Button } from "@/components/ui/button";

const toneConfig: Record<
  ToastTone,
  {
    icon: ComponentType<{ className?: string }>;
    containerClassName: string;
  }
> = {
  success: {
    icon: CheckCircle2,
    containerClassName:
      "border-success/40 bg-card/95 text-foreground shadow-[var(--shadow-sm)]",
  },
  error: {
    icon: AlertCircle,
    containerClassName:
      "border-error/40 bg-card/95 text-foreground shadow-[var(--shadow-sm)]",
  },
  warning: {
    icon: TriangleAlert,
    containerClassName:
      "border-warning/40 bg-card/95 text-foreground shadow-[var(--shadow-sm)]",
  },
  info: {
    icon: Info,
    containerClassName:
      "border-primary/30 bg-card/95 text-foreground shadow-[var(--shadow-sm)]",
  },
};

function ToastItem({ toast }: { toast: ToastMessage }) {
  const dismissToast = useUiStore((state) => state.dismissToast);
  const config = toneConfig[toast.tone];
  const Icon = config.icon;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.96 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={`pointer-events-auto w-full rounded-xl border p-4 ${config.containerClassName}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{toast.title}</p>
          {toast.description ? (
            <p className="mt-1 text-xs text-muted-foreground">{toast.description}</p>
          ) : null}
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          className="h-6 w-6 shrink-0"
          onClick={() => dismissToast(toast.id)}
          aria-label="Dismiss toast"
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    </motion.li>
  );
}

export function ToastViewport() {
  const toasts = useUiStore((state) => state.toasts);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-4 z-[70] mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
      <ul className="ml-auto flex w-full max-w-sm flex-col gap-2">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <ToastItem key={toast.id} toast={toast} />
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
