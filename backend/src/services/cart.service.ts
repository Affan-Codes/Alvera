import { Types } from 'mongoose';
import { InventoryModel } from '../models/inventory.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductVariantModel } from '../models/productVariant.model.js';
import type { ValidateCartInput } from '../validators/cart.validator.js';

const CART_CURRENCY = 'INR';
const MAX_CART_QUANTITY = 20;

type RemovedItemReason = 'UNAVAILABLE' | 'OUT_OF_STOCK';

interface RequestedCartItem {
  variantId: string;
  quantity: number;
}

interface CartValidationRow {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice?: number | null;
  thumbnailUrl?: string | null;
  isActive: boolean;
  productName?: string;
  productSlug?: string;
  productIsActive?: boolean;
  stock?: number | null;
}

interface ValidatedCartItem {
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

interface RemovedCartItem {
  variantId: string;
  reason: RemovedItemReason;
}

export interface ValidateCartResult {
  items: ValidatedCartItem[];
  removedItems: RemovedCartItem[];
  summary: {
    itemCount: number;
    subtotalPaise: number;
    currency: string;
  };
}

function normalizeRequestedItems(items: ValidateCartInput['items']): RequestedCartItem[] {
  const quantities = new Map<string, number>();
  const orderedIds: string[] = [];

  for (const item of items) {
    if (!quantities.has(item.variantId)) {
      orderedIds.push(item.variantId);
      quantities.set(item.variantId, item.quantity);
      continue;
    }

    quantities.set(item.variantId, (quantities.get(item.variantId) ?? 0) + item.quantity);
  }

  return orderedIds.map((variantId) => ({
    variantId,
    quantity: quantities.get(variantId) ?? 0,
  }));
}

function getRemovedReason(row: CartValidationRow | undefined): RemovedItemReason {
  if (!row) {
    return 'UNAVAILABLE';
  }

  if (!row.isActive || !row.productIsActive || !row.productName || !row.productSlug) {
    return 'UNAVAILABLE';
  }

  return 'OUT_OF_STOCK';
}

export async function validateCart(input: ValidateCartInput): Promise<ValidateCartResult> {
  const requestedItems = normalizeRequestedItems(input.items);
  const requestedIds = requestedItems.map((item) => new Types.ObjectId(item.variantId));

  const rows = await ProductVariantModel.aggregate<CartValidationRow>([
    {
      $match: {
        _id: { $in: requestedIds },
      },
    },
    {
      $lookup: {
        from: ProductModel.collection.name,
        localField: 'productId',
        foreignField: '_id',
        as: 'product',
      },
    },
    {
      $lookup: {
        from: InventoryModel.collection.name,
        localField: '_id',
        foreignField: 'variantId',
        as: 'inventory',
      },
    },
    {
      $addFields: {
        product: { $first: '$product' },
        inventory: { $first: '$inventory' },
      },
    },
    {
      $project: {
        _id: 1,
        productId: 1,
        sku: 1,
        size: 1,
        color: 1,
        price: 1,
        salePrice: 1,
        thumbnailUrl: 1,
        isActive: 1,
        productName: '$product.name',
        productSlug: '$product.slug',
        productIsActive: '$product.isActive',
        stock: { $ifNull: ['$inventory.stock', 0] },
      },
    },
  ]);

  const rowMap = new Map(rows.map((row) => [String(row._id), row]));
  const items: ValidatedCartItem[] = [];
  const removedItems: RemovedCartItem[] = [];
  let subtotalPaise = 0;
  let itemCount = 0;

  for (const requestedItem of requestedItems) {
    const row = rowMap.get(requestedItem.variantId);
    const maxStock = row ? Math.min(Math.max(row.stock ?? 0, 0), MAX_CART_QUANTITY) : 0;

    if (
      !row ||
      !row.isActive ||
      !row.productIsActive ||
      !row.productName ||
      !row.productSlug ||
      maxStock < 1
    ) {
      removedItems.push({
        variantId: requestedItem.variantId,
        reason: getRemovedReason(row),
      });
      continue;
    }

    const unitPricePaise =
      row.salePrice !== null && row.salePrice !== undefined && row.salePrice < row.price
        ? row.salePrice
        : row.price;
    const originalPricePaise =
      row.salePrice !== null && row.salePrice !== undefined && row.salePrice < row.price
        ? row.price
        : null;
    const quantity = Math.min(requestedItem.quantity, maxStock);

    items.push({
      productId: String(row.productId),
      productName: row.productName,
      productSlug: row.productSlug,
      variantId: String(row._id),
      sku: row.sku,
      size: row.size || null,
      color: row.color || null,
      imageUrl: row.thumbnailUrl ?? null,
      unitPricePaise,
      originalPricePaise,
      currency: CART_CURRENCY,
      quantity,
      maxStock,
    });

    subtotalPaise += unitPricePaise * quantity;
    itemCount += quantity;
  }

  return {
    items,
    removedItems,
    summary: {
      itemCount,
      subtotalPaise,
      currency: CART_CURRENCY,
    },
  };
}
