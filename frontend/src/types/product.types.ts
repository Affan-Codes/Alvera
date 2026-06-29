export interface ProductListItem {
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

export interface ProductListPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ProductListResponse {
  items: ProductListItem[];
  pagination: ProductListPagination;
}

export interface ProductDetailVariantImage {
  url: string;
  alt: string;
}

export interface ProductDetailVariant {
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

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string;
  ratingAverage: number;
  reviewCount: number;
  variants: ProductDetailVariant[];
}

export type ProductVariant = ProductDetailVariant;

export interface AdminCreatedProduct {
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

export interface CreateProductPayload {
  name: string;
  slug: string;
  description?: string;
  category: string;
  reason: string;
}

export interface VariantImagePayload {
  url: string;
  publicId: string;
  alt: string;
  position: number;
}

export interface CreateVariantPayload {
  variantId: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  salePrice?: number | null;
  thumbnailUrl: string;
  thumbnailPublicId: string;
  images: VariantImagePayload[];
  reason: string;
}

export interface UpdateVariantPayload {
  size?: string;
  color?: string;
  price?: number;
  salePrice?: number | null;
  thumbnailUrl?: string;
  thumbnailPublicId?: string;
  images?: VariantImagePayload[];
  isActive?: boolean;
  reason: string;
}
