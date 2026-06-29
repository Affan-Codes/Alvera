import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AuthFooterProps {
  children: ReactNode;
  className?: string;
}

export function AuthFooter({ children, className }: AuthFooterProps) {
  return (
    <footer
      className={cn(
        "border-t border-border pt-5 text-sm text-muted-foreground",
        "[&_[data-variant=link]]:text-muted-foreground [&_[data-variant=link]]:hover:text-foreground",
        className
      )}
    >
      {children}
    </footer>
  );
}
