import { Pencil, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

interface PhoneConfirmChipProps {
  phone: string;
  onEdit: () => void;
  disabled?: boolean;
}

export function PhoneConfirmChip({ phone, onEdit, disabled }: PhoneConfirmChipProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-elevated)] px-3.5 py-3",
        "flex items-center gap-2.5",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      <Phone className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      <p className="flex-1 text-sm font-medium text-foreground">{phone}</p>
      <button
        type="button"
        aria-label="Edit phone number"
        onClick={onEdit}
        disabled={disabled}
        className="text-muted-foreground transition-colors hover:text-foreground"
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
