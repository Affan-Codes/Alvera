import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import type {
  ApiEnvelope,
  ValidateCartItemInput,
  ValidateCartResponse,
} from "@/types";

export const cartApi = {
  async validateCart(items: ValidateCartItemInput[]): Promise<ValidateCartResponse> {
    const response = await apiClient.post<ApiEnvelope<ValidateCartResponse>>(
      "/cart/validate",
      { items },
      {
        headers: { "X-Suppress-Error-Toast": "true" },
      }
    );
    return unwrapEnvelope(response.data);
  },
};
