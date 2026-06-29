import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingDisplayProps {
  rating: number;
  size?: string;
  className?: string;
}

export function StarRatingDisplay({
  rating,
  size = "h-3.5 w-3.5",
  className,
}: StarRatingDisplayProps) {
  const filled = Math.round(rating);
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            size,
            star <= filled
              ? "fill-[var(--color-brand-secondary)] text-[var(--color-brand-secondary)]"
              : "fill-transparent text-border"
          )}
        />
      ))}
    </div>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (value: number) => void;
  hoverValue?: number;
  onHoverChange?: (value: number) => void;
  size?: string;
  className?: string;
}

export function StarRatingInput({
  value,
  onChange,
  hoverValue = 0,
  onHoverChange,
  size = "h-7 w-7",
  className,
}: StarRatingInputProps) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`Rate ${star} stars`}
          onMouseEnter={() => onHoverChange?.(star)}
          onMouseLeave={() => onHoverChange?.(0)}
          onClick={() => onChange(star)}
        >
          <Star
            className={cn(
              size,
              "cursor-pointer transition-all duration-150",
              star <= (hoverValue || value)
                ? "fill-[var(--color-brand-secondary)] text-[var(--color-brand-secondary)] scale-110"
                : "fill-transparent text-border hover:text-muted-foreground"
            )}
          />
        </button>
      ))}
    </div>
  );
}
