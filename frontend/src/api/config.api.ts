import type { ApiEnvelope, BackendCheckoutConfigResponse } from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const configApi = {
  async getCheckoutConfig(): Promise<BackendCheckoutConfigResponse> {
    const response = await apiClient.get<ApiEnvelope<BackendCheckoutConfigResponse>>(
      "/config/checkout"
    );
    return unwrapEnvelope(response.data);
  },
};
