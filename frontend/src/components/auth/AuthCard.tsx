import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";

interface AuthCardProps {
  children: ReactNode;
  className?: string;
}

export function AuthCard({ children, className }: AuthCardProps) {
  return (
    <Card
      className={cn(
        "relative w-full rounded-[1.65rem] border-border/80 bg-card/95 backdrop-blur transition-all duration-300 [box-shadow:var(--shadow-lg)]",
        "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:h-px before:rounded-t-[1.65rem] before:bg-gradient-to-r before:from-transparent before:via-white/40 before:to-transparent",
        className
      )}
    >
      <CardContent className="space-y-7 p-6 sm:p-8">{children}</CardContent>
    </Card>
  );
}
