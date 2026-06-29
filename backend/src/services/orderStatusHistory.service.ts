import type { ClientSession } from 'mongoose';
import { OrderStatusHistoryModel } from '../models/orderStatusHistory.model.js';

interface OrderStatusHistoryInput {
  orderId: string;
  fromStatus: string;
  toStatus: string;
  triggeredBy: string;
  trigger: string;
  metadata?: Record<string, unknown>;
  session?: ClientSession;
}

export async function writeOrderStatusHistory(
  input: OrderStatusHistoryInput
): Promise<void> {
  const payload = {
    orderId: input.orderId,
    fromStatus: input.fromStatus,
    toStatus: input.toStatus,
    triggeredBy: input.triggeredBy,
    trigger: input.trigger,
    metadata: input.metadata ?? {},
  };

  if (input.session) {
    await OrderStatusHistoryModel.create([payload], { session: input.session });
    return;
  }

  await OrderStatusHistoryModel.create(payload);
}
