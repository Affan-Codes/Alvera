import type {
  AdminCreatedProduct,
  ApiEnvelope,
  CreateProductPayload,
  CreateVariantPayload,
  ProductDetail,
  ProductListResponse,
  ProductVariant,
  UpdateVariantPayload,
} from "@/types";
import type {
  ProductReview,
  ReviewListResponse,
  UpsertReviewPayload,
} from "@/types/review.types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const productApi = {
  async listProducts(params?: {
    page?: number;
    limit?: number;
    category?: string;
    q?: string;
    minPrice?: number;
    maxPrice?: number;
  }): Promise<ProductListResponse> {
    const response = await apiClient.get<ApiEnvelope<ProductListResponse>>("/products", {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
        ...(params?.category ? { category: params.category } : {}),
        ...(params?.q ? { q: params.q } : {}),
        ...(params?.minPrice !== undefined ? { minPrice: params.minPrice } : {}),
        ...(params?.maxPrice !== undefined ? { maxPrice: params.maxPrice } : {}),
      },
    });
    return unwrapEnvelope(response.data);
  },

  async getProductBySlug(slug: string): Promise<ProductDetail> {
    const response = await apiClient.get<ApiEnvelope<ProductDetail>>(`/products/${slug}`);
    return unwrapEnvelope(response.data);
  },

  async listReviews(
    productId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<ReviewListResponse> {
    const response = await apiClient.get<ApiEnvelope<ReviewListResponse>>(
      `/products/${productId}/reviews`,
      {
        params: {
          page: params.page ?? 1,
          limit: params.limit ?? 10,
        },
      }
    );
    return unwrapEnvelope(response.data);
  },

  async upsertReview(
    productId: string,
    payload: UpsertReviewPayload
  ): Promise<ProductReview> {
    const response = await apiClient.post<ApiEnvelope<ProductReview>>(
      `/products/${productId}/reviews`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async createProduct(payload: CreateProductPayload): Promise<AdminCreatedProduct> {
    const response = await apiClient.post<ApiEnvelope<AdminCreatedProduct>>("/products", payload);
    return unwrapEnvelope(response.data);
  },

  async createVariant(productId: string, payload: CreateVariantPayload): Promise<ProductVariant> {
    const response = await apiClient.post<ApiEnvelope<ProductVariant>>(
      `/products/${productId}/variants`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async updateVariant(
    productId: string,
    variantId: string,
    payload: UpdateVariantPayload
  ): Promise<ProductVariant> {
    const response = await apiClient.patch<ApiEnvelope<ProductVariant>>(
      `/products/${productId}/variants/${variantId}`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async deleteVariant(
    productId: string,
    variantId: string,
    payload: { reason: string }
  ): Promise<{ message: string }> {
    const response = await apiClient.delete<ApiEnvelope<{ message: string }>>(
      `/products/${productId}/variants/${variantId}`,
      { data: payload }
    );
    return unwrapEnvelope(response.data);
  },
};
