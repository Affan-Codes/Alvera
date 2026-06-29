import { Types } from 'mongoose';
import { InventoryModel } from '../models/inventory.model.js';
import { hashString } from '../utils/crypto.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/errors.js';
import { writeAuditEvent } from './audit.service.js';

interface AdjustInventoryInput {
  delta: number;
  reason: string;
  lowStockThreshold?: number;
}

interface AdjustInventoryResult {
  variantId: string;
  delta: number;
  previousStock: number;
  newStock: number;
  lowStockThreshold: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getRetryDelayMs(attempt: number): number {
  return Math.min(25 * 2 ** (attempt - 1), 100);
}

function normalizeReason(reason: string): string {
  const trimmed = reason.trim();
  if (trimmed.length < 10) {
    throw new ValidationError('reason must be at least 10 characters');
  }
  return trimmed;
}

export async function adjustInventory(
  variantId: string,
  input: AdjustInventoryInput,
  actorId: string
): Promise<AdjustInventoryResult> {
  if (!Types.ObjectId.isValid(variantId)) {
    throw new ValidationError('Variant identifier is invalid');
  }

  const normalizedReason = normalizeReason(input.reason);

  const parsedVariantId = new Types.ObjectId(variantId);
  let previousStock: number | null = null;
  let nextLowStockThreshold: number | null = null;
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const current = await InventoryModel.findOne({ variantId: parsedVariantId })
      .select('_id stock version lowStockThreshold')
      .lean();

    if (!current) {
      throw new NotFoundError('Inventory record not found');
    }
    if (input.delta < 0 && current.stock < Math.abs(input.delta)) {
      throw new ValidationError('Inventory cannot become negative');
    }

    const updateFilter: {
      _id: unknown;
      version: number;
      stock?: { $gte: number };
    } = {
      _id: current._id,
      version: current.version,
    };
    if (input.delta < 0) {
      updateFilter.stock = { $gte: Math.abs(input.delta) };
    }

    const updateResult = await InventoryModel.updateOne(
      updateFilter,
      {
        $inc: {
          stock: input.delta,
          version: 1,
        },
        ...(input.lowStockThreshold !== undefined
          ? { $set: { lowStockThreshold: input.lowStockThreshold } }
          : {}),
      }
    );

    if (updateResult.modifiedCount === 1) {
      previousStock = current.stock;
      nextLowStockThreshold =
        input.lowStockThreshold !== undefined
          ? input.lowStockThreshold
          : current.lowStockThreshold ?? 0;
      break;
    }

    if (attempt < maxAttempts) {
      await sleep(getRetryDelayMs(attempt));
    }
  }

  if (previousStock === null || nextLowStockThreshold === null) {
    throw new ConflictError('Inventory version conflict. Retry request.');
  }

  const nextStock = previousStock + input.delta;
  await writeAuditEvent({
    eventType: 'ADMIN_INVENTORY_ADJUSTED',
    actorId,
    entityType: 'INVENTORY',
    entityId: variantId,
    payloadHash: hashString(
      JSON.stringify({
        delta: input.delta,
        previousStock,
        newStock: nextStock,
      })
    ),
    metadata: {
      reason: normalizedReason,
      delta: input.delta,
      previousStock,
      newStock: nextStock,
    },
  });

  return {
    variantId,
    delta: input.delta,
    previousStock,
    newStock: nextStock,
    lowStockThreshold: nextLowStockThreshold,
  };
}
