import { Badge } from "@/components/ui/badge";
import type { Address } from "@/types";

interface AddressSelectorProps {
  addresses: Address[];
  selectedId: string | null;
  onSelect: (address: Address) => void;
  disabled?: boolean;
}

export function AddressSelector({
  addresses,
  selectedId,
  onSelect,
  disabled,
}: AddressSelectorProps) {
  return (
    <div className="space-y-3">
      {addresses.map((address) => {
        const isSelected = selectedId === address.id;
        return (
          <button
            key={address.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(address)}
            className={`w-full rounded-lg border p-4 text-left transition ${
              isSelected ? "border-primary bg-primary/10" : "border-border hover:bg-accent"
            } ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm font-semibold">{address.fullName}</p>
                <p className="text-xs text-muted-foreground">{address.phone}</p>
              </div>
              {address.isDefault ? <Badge variant="secondary">Default</Badge> : null}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {address.line1}
              {address.line2 ? `, ${address.line2}` : ""}, {address.city}, {address.state}{" "}
              {address.pincode}, {address.country}
            </p>
          </button>
        );
      })}
    </div>
  );
}
