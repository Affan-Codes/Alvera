import mongoose, { PipelineStage, Types, type ClientSession } from 'mongoose';
import {
  createVariantUploadSignature,
  destroyCloudinaryImage,
  getCloudinaryCloudName,
} from '../config/cloudinary.js';
import {
  CLOUDINARY_SECURE_HOST,
  PRODUCT_SORT_FIELDS,
  VARIANT_IMAGE_FOLDER_ROOT,
} from '../constants/product.constants.js';
import { ORDER_STATUS, type OrderStatus } from '../constants/order.constants.js';
import { InventoryModel } from '../models/inventory.model.js';
import { OrderItemModel } from '../models/orderItem.model.js';
import { OrderModel } from '../models/order.model.js';
import { ProductModel } from '../models/product.model.js';
import { ProductVariantModel } from '../models/productVariant.model.js';
import { hashString } from '../utils/crypto.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';
import { writeAuditEvent } from './audit.service.js';
import { commitPendingUploads } from './admin.service.js';
import type {
  CreateProductInput,
  CreateVariantInput,
  CreateVariantUploadSignatureInput,
  DeleteVariantInput,
  ListProductsQuery,
  UpdateVariantInput,
} from '../validators/product.validator.js';

interface ProductListItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  representativeThumbnail: string;
  priceRange: {
    min: number;
    max: number;
  };
  hasDiscount: boolean;
  availability: boolean;
}

interface ProductListResponse {
  items: ProductListItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface CreateProductResponse {
  _id: string;
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  isActive: boolean;
  isArchived: boolean;
  ratingAverage: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

interface ProductDetailVariantImage {
  url: string;
  alt: string;
}

interface ProductDetailVariant {
  id: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice: number | null;
  thumbnailUrl: string;
  images: ProductDetailVariantImage[];
  availability: boolean;
}

interface ProductDetailResponse {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  ratingAverage: number;
  reviewCount: number;
  variants: ProductDetailVariant[];
}

interface VariantUploadSignatureResponse {
  timestamp: number;
  signature: string;
  apiKey: string;
  cloudName: string;
  folder: string;
  expiresAt: number;
}

interface DuplicateKeyErrorLike {
  code?: number;
  keyPattern?: Record<string, unknown>;
}

interface VariantImageWriteShape {
  url: string;
  publicId: string;
  alt: string;
  position: number;
}

interface CreateVariantResult {
  id: string;
  productId: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice: number | null;
  isActive: boolean;
  thumbnailUrl: string;
  images: Array<{
    url: string;
    alt: string;
    position: number;
  }>;
}

interface ListProductsAggregationRow {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  category: string;
  representativeThumbnail: string;
  priceRange: {
    min: number;
    max: number;
  };
  hasDiscount: boolean;
  availability: boolean;
}

interface ListProductsAggregationEnvelope {
  items: ListProductsAggregationRow[];
  meta: Array<{ total: number }>;
}

interface ProductDetailAggregationRow {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  category: string;
  description: string;
  ratingAverage: number;
  reviewCount: number;
  variants: Array<{
    _id: Types.ObjectId;
    sku: string;
    size: string;
    color: string;
    price: number;
    salePrice?: number | null;
    thumbnailUrl: string;
    images: Array<{
      url: string;
      alt: string;
      position: number;
    }>;
    availability: boolean;
  }>;
}

function normalizeSlug(slug: string): string {
  return slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function assertIntegerPaise(value: number, field: 'price' | 'salePrice'): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new ValidationError(`${field} must be a non-negative integer paise value`);
  }
}

function assertSalePriceStrictlyBelowPrice(
  price: number,
  salePrice: number | null | undefined
): void {
  if (salePrice === null || salePrice === undefined) {
    return;
  }
  if (salePrice >= price) {
    throw new ValidationError('salePrice must be < price');
  }
}

function isDuplicateKeyError(error: unknown): error is DuplicateKeyErrorLike {
  if (!error || typeof error !== 'object') {
    return false;
  }

  return (error as DuplicateKeyErrorLike).code === 11000;
}

function mapDuplicateError(error: unknown): never {
  if (!isDuplicateKeyError(error)) {
    throw error;
  }

  const keyPattern = error.keyPattern ?? {};
  if ('slug' in keyPattern) {
    throw new ConflictError('Product slug already exists');
  }
  if ('sku' in keyPattern) {
    throw new ConflictError('Variant SKU already exists');
  }
  if ('productId' in keyPattern && 'size' in keyPattern && 'color' in keyPattern) {
    throw new ConflictError('Variant with same size and color already exists for this product');
  }
  if ('_id' in keyPattern) {
    throw new ConflictError('Variant identifier already exists');
  }

  throw new ConflictError('Duplicate value detected');
}

function toObjectId(value: string, label: string): Types.ObjectId {
  if (!Types.ObjectId.isValid(value)) {
    throw new ValidationError(`${label} is invalid`);
  }
  return new Types.ObjectId(value);
}

function ensureHttpsCloudinaryUrl(
  urlValue: string,
  publicId: string,
  expectedFolderPrefix: string
): void {
  let parsed: URL;
  try {
    parsed = new URL(urlValue);
  } catch {
    throw new ValidationError('Image URL must be valid');
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== CLOUDINARY_SECURE_HOST) {
    throw new ValidationError('Image URL must be a secure Cloudinary URL');
  }

  const cloudName = getCloudinaryCloudName();
  const expectedPathPrefix = `/${cloudName}/image/upload/`;
  if (!parsed.pathname.startsWith(expectedPathPrefix)) {
    throw new ValidationError('Image URL is not from configured Cloudinary cloud');
  }

  if (!publicId.startsWith(expectedFolderPrefix)) {
    throw new ValidationError('Image publicId does not match variant folder');
  }

  if (!parsed.pathname.includes(`/${expectedFolderPrefix}`)) {
    throw new ValidationError('Image URL path does not match variant folder');
  }
}

function validateVariantImagesAgainstFolder(
  productId: string,
  variantId: string,
  thumbnail: { url: string; publicId: string },
  images: VariantImageWriteShape[]
): void {
  const expectedFolderPrefix = `${VARIANT_IMAGE_FOLDER_ROOT}/${productId}/variants/${variantId}/`;
  ensureHttpsCloudinaryUrl(thumbnail.url, thumbnail.publicId, expectedFolderPrefix);
  for (const image of images) {
    ensureHttpsCloudinaryUrl(image.url, image.publicId, expectedFolderPrefix);
  }
}

function readVariantImages(images: unknown): VariantImageWriteShape[] {
  if (!Array.isArray(images)) {
    return [];
  }

  const normalized: VariantImageWriteShape[] = [];
  for (const image of images) {
    if (typeof image !== 'object' || image === null) {
      throw new ValidationError('Variant image payload is invalid');
    }

    const imageRecord = image as Record<string, unknown>;
    if (
      typeof imageRecord.url !== 'string' ||
      typeof imageRecord.publicId !== 'string' ||
      typeof imageRecord.alt !== 'string' ||
      typeof imageRecord.position !== 'number'
    ) {
      throw new ValidationError('Variant image payload is invalid');
    }

    normalized.push({
      url: imageRecord.url,
      publicId: imageRecord.publicId,
      alt: imageRecord.alt,
      position: imageRecord.position,
    });
  }

  return normalized;
}

function toVariantCreateResult(variant: {
  _id: unknown;
  productId: unknown;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice?: number | null;
  isActive: boolean;
  thumbnailUrl: string;
  images?: unknown;
}): CreateVariantResult {
  const images = readVariantImages(variant.images)
    .slice()
    .sort((left, right) => left.position - right.position);

  return {
    id: String(variant._id),
    productId: String(variant.productId),
    sku: variant.sku,
    size: variant.size,
    color: variant.color,
    price: variant.price,
    salePrice: variant.salePrice ?? null,
    isActive: variant.isActive,
    thumbnailUrl: variant.thumbnailUrl,
    images: images.map((image) => ({
      url: image.url,
      alt: image.alt,
      position: image.position,
    })),
  };
}

async function assertMutableProduct(
  productId: string,
  session?: ClientSession
): Promise<Types.ObjectId> {
  const parsedId = toObjectId(productId, 'Product identifier');
  const query = ProductModel.findOne({
    _id: parsedId,
  isArchived: false,
  })
    .select('_id');

  if (session) {
    query.session(session);
  }

  const product = await query.lean();

  if (!product) {
    throw new NotFoundError('Product not found');
  }

  return parsedId;
}

async function syncProductActivationFromVariants(
  productId: Types.ObjectId,
  session?: ClientSession
): Promise<void> {
  const existsQuery = ProductVariantModel.exists({
    productId,
    isActive: true,
  });
  if (session) {
    existsQuery.session(session);
  }
  const hasActiveVariant = await existsQuery;

  await ProductModel.updateOne(
    { _id: productId, isArchived: false },
    { $set: { isActive: Boolean(hasActiveVariant) } },
    session ? { session } : undefined
  );
}

async function destroyCloudinaryImagesSafely(publicIds: string[]): Promise<void> {
  const uniquePublicIds = [...new Set(publicIds)];
  if (uniquePublicIds.length === 0) {
    return;
  }

  const settled = await Promise.allSettled(
    uniquePublicIds.map((publicId) => destroyCloudinaryImage(publicId))
  );
  const failedCount = settled.filter((result) => result.status === 'rejected').length;
  if (failedCount > 0) {
    logger.error('Cloudinary cleanup failed for variant image deletion', { failedCount });
  }
}

function normalizeCategory(category: string): string {
  return category.trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeAdminReason(reason: string): string {
  const normalized = reason.trim();
  if (normalized.length < 10) {
    throw new ValidationError('reason must be at least 10 characters');
  }
  return normalized;
}

const ORDER_STATUSES_LOCKING_VARIANT_DEACTIVATION: OrderStatus[] = [
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.SHIPPED,
];

interface ActiveOrderVariantUsageRow {
  _id: Types.ObjectId;
}

async function assertVariantNotReferencedByActiveOrders(
  variantId: Types.ObjectId,
  session: ClientSession
): Promise<void> {
  const rows = await OrderItemModel.aggregate<ActiveOrderVariantUsageRow>([
    {
      $match: {
        variantId,
      },
    },
    {
      $lookup: {
        from: OrderModel.collection.name,
        localField: 'orderId',
        foreignField: '_id',
        as: 'order',
      },
    },
    { $unwind: '$order' },
    {
      $match: {
        'order.status': { $in: ORDER_STATUSES_LOCKING_VARIANT_DEACTIVATION },
      },
    },
    { $limit: 1 },
    { $project: { _id: 1 } },
  ]).session(session);

  if (rows.length > 0) {
    throw new ConflictError('Variant is referenced by an active order');
  }
}

export async function listProducts(query: ListProductsQuery): Promise<ProductListResponse> {
  const skip = (query.page - 1) * query.limit;
  const productVariantCollection = ProductVariantModel.collection.name;
  const inventoryCollection = InventoryModel.collection.name;

  const matchStage: Record<string, unknown> = {
    isActive: true,
    isArchived: false,
  };
  if (query.category) {
    matchStage.category = normalizeCategory(query.category);
  }
  const searchTerm = query.q?.trim();
  if (searchTerm) {
    const searchRegex = new RegExp(escapeRegex(searchTerm), 'i');
    matchStage.$or = [{ name: searchRegex }, { category: searchRegex }];
  }

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    {
      $lookup: {
        from: productVariantCollection,
        let: { productId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$productId', '$$productId'] },
                  { $eq: ['$isActive', true] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 1,
              thumbnailUrl: 1,
              price: 1,
              salePrice: 1,
              createdAt: 1,
            },
          },
          { $sort: { createdAt: 1 } },
        ],
        as: 'activeVariants',
      },
    },
    { $match: { 'activeVariants.0': { $exists: true } } },
    { $unwind: '$activeVariants' },
    {
      $lookup: {
        from: inventoryCollection,
        let: { variantId: '$activeVariants._id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$variantId', '$$variantId'] } } },
          { $project: { _id: 0, stock: 1 } },
          { $limit: 1 },
        ],
        as: 'inventoryRow',
      },
    },
    {
      $addFields: {
        variantStock: { $ifNull: [{ $first: '$inventoryRow.stock' }, 0] },
        variantEffectivePrice: {
          $cond: [
            {
              $and: [
                { $ne: ['$activeVariants.salePrice', null] },
                { $lt: ['$activeVariants.salePrice', '$activeVariants.price'] },
              ],
            },
            '$activeVariants.salePrice',
            '$activeVariants.price',
          ],
        },
        variantHasDiscount: {
          $and: [
            { $ne: ['$activeVariants.salePrice', null] },
            { $lt: ['$activeVariants.salePrice', '$activeVariants.price'] },
          ],
        },
      },
    },
    {
      $group: {
        _id: '$_id',
        name: { $first: '$name' },
        slug: { $first: '$slug' },
        category: { $first: '$category' },
        createdAt: { $first: '$createdAt' },
        representativeThumbnail: { $first: '$activeVariants.thumbnailUrl' },
        minEffectivePrice: { $min: '$variantEffectivePrice' },
        maxEffectivePrice: { $max: '$variantEffectivePrice' },
        hasDiscountInt: {
          $max: {
            $cond: ['$variantHasDiscount', 1, 0],
          },
        },
        availabilityInt: {
          $max: {
            $cond: [{ $gt: ['$variantStock', 0] }, 1, 0],
          },
        },
      },
    },
  ];

  if (query.minPrice !== undefined) {
    pipeline.push({ $match: { maxEffectivePrice: { $gte: query.minPrice } } });
  }
  if (query.maxPrice !== undefined) {
    pipeline.push({ $match: { minEffectivePrice: { $lte: query.maxPrice } } });
  }

  pipeline.push(
    { $sort: { [PRODUCT_SORT_FIELDS.CREATED_AT]: -1, _id: -1 } },
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: query.limit },
          {
            $project: {
              _id: 1,
              name: 1,
              slug: 1,
              category: 1,
              representativeThumbnail: 1,
              priceRange: {
                min: '$minEffectivePrice',
                max: '$maxEffectivePrice',
              },
              hasDiscount: { $eq: ['$hasDiscountInt', 1] },
              availability: { $eq: ['$availabilityInt', 1] },
            },
          },
        ],
        meta: [{ $count: 'total' }],
      },
    }
  );

  const [aggregationResult] = await ProductModel.aggregate<ListProductsAggregationEnvelope>(
    pipeline
  );

  const items = (aggregationResult?.items ?? []).map((item) => ({
    id: String(item._id),
    name: item.name,
    slug: item.slug,
    category: item.category,
    representativeThumbnail: item.representativeThumbnail,
    priceRange: {
      min: item.priceRange.min,
      max: item.priceRange.max,
    },
    hasDiscount: item.hasDiscount,
    availability: item.availability,
  }));

  const total = aggregationResult?.meta[0]?.total ?? 0;

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getProductBySlug(slug: string): Promise<ProductDetailResponse> {
  const normalizedSlug = normalizeSlug(slug);
  const productVariantCollection = ProductVariantModel.collection.name;
  const inventoryCollection = InventoryModel.collection.name;

  const [row] = await ProductModel.aggregate<ProductDetailAggregationRow>([
    {
      $match: {
        slug: normalizedSlug,
        isActive: true,
        isArchived: false,
      },
    },
    {
      $lookup: {
        from: productVariantCollection,
        let: { productId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$productId', '$$productId'] },
                  { $eq: ['$isActive', true] },
                ],
              },
            },
          },
          { $sort: { createdAt: 1 } },
          {
            $lookup: {
              from: inventoryCollection,
              let: { variantId: '$_id' },
              pipeline: [
                { $match: { $expr: { $eq: ['$variantId', '$$variantId'] } } },
                { $project: { _id: 0, stock: 1 } },
                { $limit: 1 },
              ],
              as: 'inventoryRow',
            },
          },
          {
            $addFields: {
              stockQty: { $ifNull: [{ $first: '$inventoryRow.stock' }, 0] },
            },
          },
          {
            $project: {
              _id: 1,
              sku: 1,
              size: 1,
              color: 1,
              price: 1,
              salePrice: 1,
              thumbnailUrl: 1,
              images: {
                $map: {
                  input: '$images',
                  as: 'image',
                  in: {
                    url: '$$image.url',
                    alt: '$$image.alt',
                    position: '$$image.position',
                  },
                },
              },
              availability: { $gt: ['$stockQty', 0] },
            },
          },
        ],
        as: 'variants',
      },
    },
    { $match: { 'variants.0': { $exists: true } } },
    {
      $project: {
        _id: 1,
        name: 1,
        slug: 1,
        category: 1,
        description: 1,
        ratingAverage: 1,
        reviewCount: 1,
        variants: 1,
      },
    },
  ]);

  if (!row) {
    throw new NotFoundError('Product not found');
  }

  return {
    id: String(row._id),
    name: row.name,
    slug: row.slug,
    category: row.category,
    description: row.description,
    ratingAverage: row.ratingAverage ?? 0,
    reviewCount: row.reviewCount ?? 0,
    variants: row.variants.map((variant) => ({
      id: String(variant._id),
      sku: variant.sku,
      size: variant.size,
      color: variant.color,
      price: variant.price,
      salePrice: variant.salePrice ?? null,
      thumbnailUrl: variant.thumbnailUrl,
      images: variant.images
        .slice()
        .sort((left, right) => left.position - right.position)
        .map((image) => ({
          url: image.url,
          alt: image.alt,
        })),
      availability: variant.availability,
    })),
  };
}

export async function createProduct(
  input: CreateProductInput,
  actorId: string
): Promise<CreateProductResponse> {
  const reason = normalizeAdminReason(input.reason);

  try {
    const created = await ProductModel.create({
      name: input.name.trim(),
      slug: normalizeSlug(input.slug),
      description: input.description?.trim() ?? '',
      category: normalizeCategory(input.category),
      isActive: false,
      isArchived: false,
    });

    await writeAuditEvent({
      eventType: 'ADMIN_PRODUCT_CREATED',
      actorId,
      entityType: 'PRODUCT',
      entityId: String(created._id),
      payloadHash: hashString(
        JSON.stringify({
          slug: created.slug,
          category: created.category,
        })
      ),
      metadata: {
        reason,
      },
    });

    return {
      _id: String(created._id),
      id: String(created._id),
      name: created.name,
      slug: created.slug,
      category: created.category,
      description: created.description ?? '',
      isActive: created.isActive,
      isArchived: created.isArchived,
      ratingAverage: created.ratingAverage,
      reviewCount: created.reviewCount,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  } catch (error) {
    mapDuplicateError(error);
  }
}

export async function createVariant(
  productId: string,
  input: CreateVariantInput,
  actorId: string
): Promise<CreateVariantResult> {
  const reason = normalizeAdminReason(input.reason);
  const parsedProductId = toObjectId(productId, 'Product identifier');
  const variantObjectId = toObjectId(input.variantId, 'Variant identifier');
  const session = await mongoose.startSession();

  const normalizedImages = input.images
    .slice()
    .sort((left, right) => left.position - right.position)
    .map((image) => ({
      url: image.url,
      publicId: image.publicId,
      alt: image.alt.trim(),
      position: image.position,
    }));

  validateVariantImagesAgainstFolder(
    String(parsedProductId),
    String(variantObjectId),
    {
      url: input.thumbnailUrl,
      publicId: input.thumbnailPublicId,
    },
    normalizedImages
  );

  assertIntegerPaise(input.price, 'price');
  if (input.salePrice !== undefined) {
    assertIntegerPaise(input.salePrice, 'salePrice');
  }
  assertSalePriceStrictlyBelowPrice(input.price, input.salePrice);

  try {
    const transactionResult = await session.withTransaction<CreateVariantResult>(async () => {
      const productObjectId = await assertMutableProduct(productId, session);
      const created = await ProductVariantModel.create(
        [
          {
            _id: variantObjectId,
            productId: productObjectId,
            sku: input.sku.trim(),
            size: input.size.trim(),
            color: input.color.trim(),
            price: input.price,
            salePrice: input.salePrice ?? null,
            thumbnailUrl: input.thumbnailUrl,
            thumbnailPublicId: input.thumbnailPublicId,
            images: normalizedImages,
            isActive: true,
          },
        ],
        { session }
      );

      const variant = created[0];
      if (!variant) {
        throw new ValidationError('Variant creation failed');
      }

      await InventoryModel.create(
        [
          {
            variantId: variant._id,
            stock: 0,
            version: 0,
          },
        ],
        { session }
      );

      await syncProductActivationFromVariants(productObjectId, session);
      return toVariantCreateResult({
        _id: variant._id,
        productId: variant.productId,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        price: variant.price,
        salePrice: variant.salePrice ?? null,
        isActive: variant.isActive,
        thumbnailUrl: variant.thumbnailUrl,
        images: variant.images,
      });
    });

    if (!transactionResult) {
      throw new ValidationError('Variant creation failed');
    }

    const createdVariant = transactionResult;
    await writeAuditEvent({
      eventType: 'ADMIN_VARIANT_CREATED',
      actorId,
      entityType: 'PRODUCT_VARIANT',
      entityId: createdVariant.id,
      payloadHash: hashString(
        JSON.stringify({
          productId: createdVariant.productId,
          price: createdVariant.price,
          salePrice: createdVariant.salePrice,
        })
      ),
      metadata: {
        reason,
      },
    });

    await commitPendingUploads(
      [
        input.thumbnailPublicId,
        ...normalizedImages.map((image) => image.publicId),
      ],
      actorId
    );

    return createdVariant;
  } catch (error) {
    mapDuplicateError(error);
  } finally {
    await session.endSession();
  }
}

export async function updateVariant(
  productId: string,
  variantId: string,
  input: UpdateVariantInput,
  actorId: string
): Promise<CreateVariantResult> {
  const reason = normalizeAdminReason(input.reason);
  const parsedVariantId = toObjectId(variantId, 'Variant identifier');
  const session = await mongoose.startSession();
  const transactionResult = await (async () => {
    try {
      return await session.withTransaction<{
        updatedVariant: CreateVariantResult;
        removedPublicIds: string[];
        previousPrice: number;
        previousSalePrice: number | null;
      }>(async () => {
      const parsedProductId = await assertMutableProduct(productId, session);
      const variant = await ProductVariantModel.findOne({
        _id: parsedVariantId,
        productId: parsedProductId,
      }).session(session);

      if (!variant) {
        throw new NotFoundError('Variant not found');
      }

      const previousPrice = variant.price;
      const previousSalePrice = variant.salePrice ?? null;

      const currentImages = readVariantImages(variant.images);
      const oldPublicIds = new Set<string>([
        variant.thumbnailPublicId,
        ...currentImages.map((image) => image.publicId),
      ]);

      const nextPrice = input.price ?? variant.price;
      const nextSalePrice =
        input.salePrice === undefined
          ? variant.salePrice ?? null
          : input.salePrice === null
            ? null
            : input.salePrice;

      assertIntegerPaise(nextPrice, 'price');
      if (nextSalePrice !== null) {
        assertIntegerPaise(nextSalePrice, 'salePrice');
      }
      assertSalePriceStrictlyBelowPrice(nextPrice, nextSalePrice);

      if (
        (input.thumbnailUrl !== undefined && input.thumbnailPublicId === undefined) ||
        (input.thumbnailPublicId !== undefined && input.thumbnailUrl === undefined)
      ) {
        throw new ValidationError('thumbnailUrl and thumbnailPublicId must be provided together');
      }

      const nextImages: VariantImageWriteShape[] =
        input.images !== undefined
          ? input.images
              .slice()
              .sort((left, right) => left.position - right.position)
              .map((image) => ({
                url: image.url,
                publicId: image.publicId,
                alt: image.alt.trim(),
                position: image.position,
              }))
          : currentImages.map((image) => ({
              url: image.url,
              publicId: image.publicId,
              alt: image.alt,
              position: image.position,
            }));

      const nextThumbnail = {
        url: input.thumbnailUrl ?? variant.thumbnailUrl,
        publicId: input.thumbnailPublicId ?? variant.thumbnailPublicId,
      };

      validateVariantImagesAgainstFolder(productId, variantId, nextThumbnail, nextImages);

      if (input.size !== undefined) variant.size = input.size.trim();
      if (input.color !== undefined) variant.color = input.color.trim();
      if (input.price !== undefined) variant.price = input.price;
      variant.salePrice = nextSalePrice;
      if (input.isActive === false && variant.isActive) {
        await assertVariantNotReferencedByActiveOrders(variant._id, session);
      }
      if (input.isActive !== undefined) variant.isActive = input.isActive;
      if (input.thumbnailUrl !== undefined) variant.thumbnailUrl = input.thumbnailUrl;
      if (input.thumbnailPublicId !== undefined) {
        variant.thumbnailPublicId = input.thumbnailPublicId;
      }
      if (input.images !== undefined) {
        variant.set(
          'images',
          nextImages.map((image) => ({
            url: image.url,
            publicId: image.publicId,
            alt: image.alt,
            position: image.position,
          }))
        );
      }

      await variant.save({ session });
      await syncProductActivationFromVariants(parsedProductId, session);

      const newPublicIds = new Set<string>([
        variant.thumbnailPublicId,
        ...readVariantImages(variant.images).map((image) => image.publicId),
      ]);
      const removedPublicIds = [...oldPublicIds].filter((publicId) => !newPublicIds.has(publicId));
      const updatedVariant = toVariantCreateResult({
        _id: variant._id,
        productId: variant.productId,
        sku: variant.sku,
        size: variant.size,
        color: variant.color,
        price: variant.price,
        salePrice: variant.salePrice ?? null,
        isActive: variant.isActive,
        thumbnailUrl: variant.thumbnailUrl,
        images: variant.images,
      });

      return {
        updatedVariant,
        removedPublicIds,
        previousPrice,
        previousSalePrice,
      };
      });
    } catch (error) {
      mapDuplicateError(error);
    } finally {
      await session.endSession();
    }
  })();

  if (!transactionResult) {
    throw new ValidationError('Variant update failed');
  }

  const { updatedVariant, removedPublicIds, previousPrice, previousSalePrice } =
    transactionResult;
  await destroyCloudinaryImagesSafely(removedPublicIds);

  await writeAuditEvent({
    eventType: 'ADMIN_VARIANT_UPDATED',
    actorId,
    entityType: 'PRODUCT_VARIANT',
    entityId: updatedVariant.id,
    payloadHash: hashString(
      JSON.stringify({
        price: updatedVariant.price,
        salePrice: updatedVariant.salePrice,
        isActive: updatedVariant.isActive,
      })
    ),
    metadata: {
      reason,
    },
  });

  if (
    updatedVariant.price !== previousPrice ||
    updatedVariant.salePrice !== previousSalePrice
  ) {
    const previousEffectivePrice = previousSalePrice ?? previousPrice;
    const nextEffectivePrice = updatedVariant.salePrice ?? updatedVariant.price;
    const effectivePriceDelta = nextEffectivePrice - previousEffectivePrice;

    await writeAuditEvent({
      eventType: 'ADMIN_VARIANT_PRICE_CHANGED',
      actorId,
      entityType: 'PRODUCT_VARIANT',
      entityId: updatedVariant.id,
      payloadHash: hashString(
        JSON.stringify({
          previousPrice,
          previousSalePrice,
          nextPrice: updatedVariant.price,
          nextSalePrice: updatedVariant.salePrice,
          effectivePriceDelta,
        })
      ),
      metadata: {
        reason,
        previousPrice,
        nextPrice: updatedVariant.price,
        priceDelta: updatedVariant.price - previousPrice,
        previousSalePrice,
        nextSalePrice: updatedVariant.salePrice,
        salePriceDelta:
          updatedVariant.salePrice === null || previousSalePrice === null
            ? null
            : updatedVariant.salePrice - previousSalePrice,
        effectivePriceDelta,
      },
    });
  }

  return updatedVariant;
}

export async function deleteVariant(
  productId: string,
  variantId: string,
  input: DeleteVariantInput,
  actorId: string
): Promise<void> {
  const reason = normalizeAdminReason(input.reason);
  const parsedProductId = toObjectId(productId, 'Product identifier');
  const parsedVariantId = toObjectId(variantId, 'Variant identifier');
  const session = await mongoose.startSession();
  let publicIdsToDelete: string[] = [];
  let deletedVariantId: string | null = null;

  try {
    await session.withTransaction(async () => {
      await assertMutableProduct(productId, session);
      const variant = await ProductVariantModel.findOne({
        _id: parsedVariantId,
        productId: parsedProductId,
      }).session(session);

      if (!variant) {
        throw new NotFoundError('Variant not found');
      }

      publicIdsToDelete = [
        variant.thumbnailPublicId,
        ...readVariantImages(variant.images).map((image) => image.publicId),
      ];
      deletedVariantId = String(variant._id);

      await ProductVariantModel.deleteOne({ _id: variant._id }, { session });
      await InventoryModel.deleteOne({ variantId: variant._id }, { session });
      await syncProductActivationFromVariants(parsedProductId, session);
    });
  } finally {
    await session.endSession();
  }

  if (!deletedVariantId) {
    throw new ValidationError('Variant deletion failed');
  }

  await destroyCloudinaryImagesSafely(publicIdsToDelete);
  await writeAuditEvent({
    eventType: 'ADMIN_VARIANT_DELETED',
    actorId,
    entityType: 'PRODUCT_VARIANT',
    entityId: deletedVariantId,
    payloadHash: hashString(
      JSON.stringify({
        productId,
        variantId: deletedVariantId,
      })
    ),
    metadata: {
      reason,
    },
  });
}

export async function createVariantImageUploadSignature(
  input: CreateVariantUploadSignatureInput
): Promise<VariantUploadSignatureResponse> {
  await assertMutableProduct(input.productId);

  const payload = createVariantUploadSignature(input.productId, input.variantId);
  return {
    timestamp: payload.timestamp,
    signature: payload.signature,
    apiKey: payload.apiKey,
    cloudName: payload.cloudName,
    folder: `${payload.folder}/`,
    expiresAt: payload.expiresAt,
  };
}
