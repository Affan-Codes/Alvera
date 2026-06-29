import { Tag, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CouponInputProps {
  appliedCode: string | null;
  value: string;
  disabled?: boolean;
  onValueChange: (value: string) => void;
  onApply: (code: string) => void;
  onRemove: () => void;
  isPending?: boolean;
  error?: string | null;
}

export function CouponInput({
  appliedCode,
  value,
  disabled,
  onValueChange,
  onApply,
  onRemove,
  isPending,
  error,
}: CouponInputProps) {
  const handleApply = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    onApply(trimmed);
  };

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-[var(--color-state-success)]/40 bg-[var(--color-state-success)]/8 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Tag className="h-3.5 w-3.5 text-[var(--color-state-success)]" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-state-success)]">
            {appliedCode} applied
          </span>
        </div>
        <button
          type="button"
          onClick={onRemove}
          disabled={disabled}
          className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-40"
          aria-label="Remove coupon"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input
          placeholder="Coupon code"
          value={value}
          onChange={(e) => onValueChange(e.target.value.toUpperCase())}
          disabled={disabled || isPending}
          onKeyDown={(e) => {
            if (e.key === "Enter" && value.trim()) {
              handleApply(value);
            }
          }}
          className="h-10 rounded-xl bg-[var(--color-surface-elevated)] text-sm uppercase tracking-[0.08em]"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-10 shrink-0 rounded-xl px-4 text-[11px] font-medium uppercase tracking-[0.12em]"
          disabled={disabled || isPending || !value.trim()}
          onClick={() => handleApply(value)}
        >
          {isPending ? "Applying..." : "Apply"}
        </Button>
      </div>
      {error && (
        <p className="text-[11px] text-destructive">{error}</p>
      )}
    </div>
  );
}
