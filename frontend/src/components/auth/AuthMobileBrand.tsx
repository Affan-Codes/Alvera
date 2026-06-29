import { motion } from "framer-motion";
import { AUTH_EASE } from "@/utils/motion";

export function AuthMobileBrand() {
  return (
    <motion.div
      className="flex flex-col items-center gap-1.5 pb-2 lg:hidden"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: AUTH_EASE }}
    >
      <span className="font-[family-name:var(--font-display)] text-xl tracking-[0.2em] text-foreground uppercase">
        Aaysha Collections
      </span>
      <div className="h-px w-8 rounded-full bg-[var(--color-brand-primary)]" />
      <p className="text-center text-xs tracking-[0.12em] text-muted-foreground">
        Curated fashion for every occasion
      </p>
    </motion.div>
  );
}
