import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import type {
  ApiEnvelope,
  ModerateReviewPayload,
  ProductReview,
  ReviewListResponse,
} from "@/types";

export const reviewApi = {
  async listPendingReviews(
    params: { page?: number; limit?: number } = {}
  ): Promise<ReviewListResponse> {
    const response = await apiClient.get<ApiEnvelope<ReviewListResponse>>(
      "/reviews/pending",
      { params }
    );
    return unwrapEnvelope(response.data);
  },

  async moderateReview(
    reviewId: string,
    payload: ModerateReviewPayload
  ): Promise<ProductReview> {
    const response = await apiClient.patch<ApiEnvelope<ProductReview>>(
      `/reviews/${reviewId}/moderate`,
      payload
    );
    return unwrapEnvelope(response.data);
  },
};
