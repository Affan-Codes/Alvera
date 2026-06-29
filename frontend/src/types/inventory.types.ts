export interface AdjustInventoryPayload {
  delta: number;
  lowStockThreshold?: number;
  reason: string;
}

export interface AdjustInventoryResult {
  variantId: string;
  delta: number;
  previousStock: number;
  newStock: number;
  lowStockThreshold: number;
}

export interface InventoryRecord {
  _id: string;
  variantId: string;
  stock: number;
  lowStockThreshold: number;
  version: number;
  createdAt: string;
  updatedAt: string;
}
