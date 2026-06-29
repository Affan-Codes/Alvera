import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import type {
  AdjustInventoryPayload,
  AdjustInventoryResult,
  ApiEnvelope,
} from "@/types";

export const inventoryApi = {
  async adjustInventory(
    variantId: string,
    payload: AdjustInventoryPayload
  ): Promise<AdjustInventoryResult> {
    const response = await apiClient.patch<ApiEnvelope<AdjustInventoryResult>>(
      `/inventory/${variantId}`,
      payload
    );
    return unwrapEnvelope(response.data);
  },
};
