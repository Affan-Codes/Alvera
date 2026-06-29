import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";
import { createIdempotencyKey } from "@/utils/idempotency";
import type { ApiEnvelope, CreateRefundPayload, CreateRefundResponse } from "@/types";

export const refundApi = {
  async createRefund(
    orderId: string,
    payload: CreateRefundPayload,
    idempotencyKey = createIdempotencyKey("refund-create")
  ): Promise<CreateRefundResponse> {
    const response = await apiClient.post<ApiEnvelope<CreateRefundResponse>>(
      `/refunds/${orderId}`,
      payload,
      {
        headers: { "Idempotency-Key": idempotencyKey },
      }
    );
    return unwrapEnvelope(response.data);
  },
};
