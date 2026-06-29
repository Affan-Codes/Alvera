export interface ValidateCartItemInput {
  variantId: string;
  quantity: number;
}

export interface ValidatedCartItem {
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  size: string | null;
  color: string | null;
  imageUrl: string | null;
  unitPricePaise: number;
  originalPricePaise: number | null;
  currency: string;
  quantity: number;
  maxStock: number;
}

export interface RemovedCartItem {
  variantId: string;
  reason: "UNAVAILABLE" | "OUT_OF_STOCK";
}

export interface ValidateCartResponse {
  items: ValidatedCartItem[];
  removedItems: RemovedCartItem[];
  summary: {
    itemCount: number;
    subtotalPaise: number;
    currency: string;
  };
}
