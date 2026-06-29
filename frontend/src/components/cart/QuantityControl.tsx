import { Minus, Plus } from "lucide-react";

interface QuantityControlProps {
  value: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}

export function QuantityControl({ value, max, onChange, disabled }: QuantityControlProps) {
  return (
    <div className="inline-flex items-center rounded-full border border-border/60 bg-card/60 p-0.5">
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={disabled || value <= 1}
        onClick={() => onChange(value - 1)}
        className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground
                   transition-colors hover:bg-[var(--color-surface-elevated-hover)] hover:text-foreground
                   disabled:cursor-not-allowed disabled:opacity-30"
      >
        <Minus className="h-3 w-3" />
      </button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums text-foreground">
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
        className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground
                   transition-colors hover:bg-[var(--color-surface-elevated-hover)] hover:text-foreground
                   disabled:cursor-not-allowed disabled:opacity-30"
      >
        <Plus className="h-3 w-3" />
      </button>
    </div>
  );
}
