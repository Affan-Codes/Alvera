import { productApi } from "@/api/product.api";
import type { ProductListResponse, ProductReview } from "@/types";
import type { UpsertReviewPayload } from "@/types/review.types";

export const catalogService = {
  listProducts: (params?: {
    page?: number;
    limit?: number;
    category?: string;
    q?: string;
    minPrice?: number;
    maxPrice?: number;
  }): Promise<ProductListResponse> => productApi.listProducts(params),
  getProductBySlug: (slug: string) => productApi.getProductBySlug(slug),
  listReviews: (productId: string, page = 1, limit = 10) =>
    productApi.listReviews(productId, { page, limit }),
  upsertReview: (productId: string, payload: UpsertReviewPayload): Promise<ProductReview> =>
    productApi.upsertReview(productId, payload),
};
