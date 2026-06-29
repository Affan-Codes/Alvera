import type { RefundStatus } from "@/types/enums";

export interface CreateRefundPayload {
  reason: string;
}

export interface CreateRefundResponse {
  refundId: string;
  status: RefundStatus;
}
