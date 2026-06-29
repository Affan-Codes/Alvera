import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { ProductVariantModel } from '../src/models/productVariant.model.js';
import { validateCart } from '../src/services/cart.service.js';

describe('cart service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clamps quantity to live stock and maps sale pricing', async () => {
    const variantId = new Types.ObjectId();
    const productId = new Types.ObjectId();

    vi.spyOn(ProductVariantModel, 'aggregate').mockResolvedValue([
      {
        _id: variantId,
        productId,
        sku: 'SKU-1',
        size: 'M',
        color: 'blue',
        price: 49900,
        salePrice: 39900,
        thumbnailUrl: 'https://example.com/image.jpg',
        isActive: true,
        productName: 'Silk Kurta',
        productSlug: 'silk-kurta',
        productIsActive: true,
        stock: 3,
      },
    ] as never);

    const result = await validateCart({
      items: [{ variantId: String(variantId), quantity: 5 }],
    });

    expect(result.items).toEqual([
      {
        productId: String(productId),
        productName: 'Silk Kurta',
        productSlug: 'silk-kurta',
        variantId: String(variantId),
        sku: 'SKU-1',
        size: 'M',
        color: 'blue',
        imageUrl: 'https://example.com/image.jpg',
        unitPricePaise: 39900,
        originalPricePaise: 49900,
        currency: 'INR',
        quantity: 3,
        maxStock: 3,
      },
    ]);
    expect(result.removedItems).toEqual([]);
    expect(result.summary).toEqual({
      itemCount: 3,
      subtotalPaise: 119700,
      currency: 'INR',
    });
  });

  it('removes missing, inactive, and out-of-stock variants', async () => {
    const inactiveVariantId = new Types.ObjectId();
    const outOfStockVariantId = new Types.ObjectId();
    const inactiveProductVariantId = new Types.ObjectId();
    const productId = new Types.ObjectId();

    vi.spyOn(ProductVariantModel, 'aggregate').mockResolvedValue([
      {
        _id: inactiveVariantId,
        productId,
        sku: 'SKU-INACTIVE',
        size: 'L',
        color: 'black',
        price: 25000,
        salePrice: null,
        thumbnailUrl: null,
        isActive: false,
        productName: 'Inactive Variant',
        productSlug: 'inactive-variant',
        productIsActive: true,
        stock: 8,
      },
      {
        _id: outOfStockVariantId,
        productId,
        sku: 'SKU-OOS',
        size: 'S',
        color: 'green',
        price: 19000,
        salePrice: null,
        thumbnailUrl: null,
        isActive: true,
        productName: 'Out Of Stock',
        productSlug: 'out-of-stock',
        productIsActive: true,
        stock: 0,
      },
      {
        _id: inactiveProductVariantId,
        productId,
        sku: 'SKU-PRODUCT-INACTIVE',
        size: 'XL',
        color: 'red',
        price: 32000,
        salePrice: null,
        thumbnailUrl: null,
        isActive: true,
        productName: 'Archived Product Variant',
        productSlug: 'archived-product-variant',
        productIsActive: false,
        stock: 4,
      },
    ] as never);

    const missingVariantId = String(new Types.ObjectId());
    const result = await validateCart({
      items: [
        { variantId: String(inactiveVariantId), quantity: 1 },
        { variantId: String(outOfStockVariantId), quantity: 2 },
        { variantId: String(inactiveProductVariantId), quantity: 1 },
        { variantId: missingVariantId, quantity: 1 },
      ],
    });

    expect(result.items).toEqual([]);
    expect(result.removedItems).toEqual([
      { variantId: String(inactiveVariantId), reason: 'UNAVAILABLE' },
      { variantId: String(outOfStockVariantId), reason: 'OUT_OF_STOCK' },
      { variantId: String(inactiveProductVariantId), reason: 'UNAVAILABLE' },
      { variantId: missingVariantId, reason: 'UNAVAILABLE' },
    ]);
    expect(result.summary).toEqual({
      itemCount: 0,
      subtotalPaise: 0,
      currency: 'INR',
    });
  });

  it('collapses duplicate variant entries before validating', async () => {
    const variantId = new Types.ObjectId();
    const productId = new Types.ObjectId();

    vi.spyOn(ProductVariantModel, 'aggregate').mockResolvedValue([
      {
        _id: variantId,
        productId,
        sku: 'SKU-DUP',
        size: 'M',
        color: 'ivory',
        price: 15000,
        salePrice: null,
        thumbnailUrl: null,
        isActive: true,
        productName: 'Cotton Set',
        productSlug: 'cotton-set',
        productIsActive: true,
        stock: 20,
      },
    ] as never);

    const result = await validateCart({
      items: [
        { variantId: String(variantId), quantity: 2 },
        { variantId: String(variantId), quantity: 4 },
      ],
    });

    expect(result.items[0]?.quantity).toBe(6);
    expect(result.summary.subtotalPaise).toBe(90000);
  });
});
