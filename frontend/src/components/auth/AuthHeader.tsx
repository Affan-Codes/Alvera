import { cn } from "@/lib/utils";

interface AuthHeaderProps {
  title: string;
  description: string;
  className?: string;
}

export function AuthHeader({ title, description, className }: AuthHeaderProps) {
  return (
    <header className={cn("space-y-2.5", className)}>
      <h1 className="font-[family-name:var(--font-display)] text-4xl leading-[0.94] font-semibold tracking-[-0.01em] text-foreground sm:text-[2.65rem]">
        {title}
      </h1>
      <p className="text-sm leading-[1.65] text-muted-foreground">{description}</p>
    </header>
  );
}
