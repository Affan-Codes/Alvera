import type { ClientSession } from 'mongoose';
import { AuditEventModel } from '../models/auditEvent.model.js';
import type { AuditEvent } from '../types/audit.types.js';

export async function writeAuditEvent(
  event: AuditEvent,
  session?: ClientSession
): Promise<void> {
  const metadata = new Map(Object.entries(event.metadata));

  const payload = {
    eventType: event.eventType,
    actorId: event.actorId,
    entityType: event.entityType,
    entityId: event.entityId,
    payloadHash: event.payloadHash,
    metadata,
  };

  if (session) {
    await AuditEventModel.create([payload], { session });
  } else {
    await AuditEventModel.create(payload);
  }
}
