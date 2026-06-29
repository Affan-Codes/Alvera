import { logger } from '../utils/logger.js';
import { destroyCloudinaryImage } from '../config/cloudinary.js';
import { PendingUploadModel } from '../models/pendingUpload.model.js';
import { reconcilePayments, reconcileShipments } from './reconciliation.service.js';
import { retryFailedWebhookEvents } from './webhook.service.js';

let intervalRef: NodeJS.Timeout | null = null;
let orphanCleanupRef: NodeJS.Timeout | null = null;

async function cleanupOrphanedUploads(): Promise<void> {
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const orphans = await PendingUploadModel.find({
    status: 'PENDING',
    createdAt: { $lt: cutoff },
  }).lean();

  for (const orphan of orphans) {
    try {
      await destroyCloudinaryImage(orphan.publicId);
      await PendingUploadModel.updateOne(
        { _id: orphan._id },
        { $set: { status: 'ORPHANED' } }
      );
      logger.info('Cleaned orphaned upload', { publicId: orphan.publicId });
    } catch (err) {
      logger.error('Failed to clean orphan', { publicId: orphan.publicId, err });
    }
  }
}

export function startSchedulers(): void {
  if (intervalRef) return;

  intervalRef = setInterval(async () => {
    try {
      const [paymentResult, shipmentResult, retryCount] = await Promise.all([
        reconcilePayments(30),
        reconcileShipments(60),
        retryFailedWebhookEvents(),
      ]);

      logger.info('Background reconciliation tick', {
        paymentUpdated: paymentResult.updated,
        shipmentUpdated: shipmentResult.updated,
        webhookRetryCandidates: retryCount,
      });
    } catch (error) {
      logger.error('Background scheduler failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }, 5 * 60 * 1000);

  if (!orphanCleanupRef) {
    orphanCleanupRef = setInterval(async () => {
      try {
        await cleanupOrphanedUploads();
      } catch (error) {
        logger.error('Orphaned upload cleanup failed', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }, 6 * 60 * 60 * 1000);
  }
}

export function stopSchedulers(): void {
  if (!intervalRef) return;
  clearInterval(intervalRef);
  intervalRef = null;

  if (orphanCleanupRef) {
    clearInterval(orphanCleanupRef);
    orphanCleanupRef = null;
  }
}
