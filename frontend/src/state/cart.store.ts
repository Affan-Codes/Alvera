import { create } from "zustand";
import { persist } from "zustand/middleware";
import { clampQuantity } from "@/utils/format";

export interface CartItem {
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  size?: string;
  color?: string;
  unitPrice: number;
  originalPrice?: number;
  currency: string;
  quantity: number;
  maxStock: number;
  imageUrl?: string;
}

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (variantId: string) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  replaceItems: (items: CartItem[]) => void;
  clearCart: () => void;
}

function mergeItem(existing: CartItem, qty: number): CartItem {
  const nextQty = clampQuantity(existing.quantity + qty);
  return {
    ...existing,
    quantity: Math.min(nextQty, existing.maxStock),
  };
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      addItem: (item, quantity = 1) => {
        set((state) => {
          const existing = state.items.find((entry) => entry.variantId === item.variantId);
          if (!existing) {
            return {
              items: [
                ...state.items,
                {
                  ...item,
                  quantity: Math.min(clampQuantity(quantity), item.maxStock),
                },
              ],
            };
          }
          return {
            items: state.items.map((entry) =>
              entry.variantId === item.variantId ? mergeItem(entry, quantity) : entry
            ),
          };
        });
      },
      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((entry) => entry.variantId !== variantId),
        })),
      setQuantity: (variantId, quantity) =>
        set((state) => ({
          items: state.items.map((entry) =>
            entry.variantId === variantId
              ? {
                  ...entry,
                  quantity: Math.min(clampQuantity(quantity), entry.maxStock),
                }
              : entry
          ),
        })),
      replaceItems: (items) => set({ items }),
      clearCart: () => set({ items: [] }),
    }),
    { name: "aaysha-collections-cart", version: 1 }
  )
);
