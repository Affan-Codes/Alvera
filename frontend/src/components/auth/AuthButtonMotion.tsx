import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { AUTH_EASE } from "@/utils/motion";

interface AuthButtonMotionProps {
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}

export function AuthButtonMotion({ children, disabled, className }: AuthButtonMotionProps) {
  return (
    <motion.div
      className={cn("overflow-hidden", className)}
      whileHover={disabled ? undefined : { scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.99 }}
      transition={{ duration: 0.28, ease: AUTH_EASE }}
      style={{ transformOrigin: "left center" }}
    >
      {children}
    </motion.div>
  );
}
