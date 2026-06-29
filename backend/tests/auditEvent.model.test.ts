import { describe, expect, it, vi, afterEach } from 'vitest';
import { AuditEventModel } from '../src/models/auditEvent.model.js';
import { writeAuditEvent } from '../src/services/audit.service.js';

describe('audit event metadata', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('preserves primitive metadata types on the schema', () => {
    const doc = new AuditEventModel({
      eventType: 'ORDER_CREATED',
      actorId: 'actor-1',
      entityType: 'ORDER',
      entityId: 'order-1',
      payloadHash: 'hash-1',
      metadata: {
        subtotal: 1250,
        emailChanged: false,
        previousValue: null,
        source: 'checkout',
      },
    });

    expect(doc.metadata.get('subtotal')).toBe(1250);
    expect(doc.metadata.get('emailChanged')).toBe(false);
    expect(doc.metadata.get('previousValue')).toBeNull();
    expect(doc.metadata.get('source')).toBe('checkout');
  });

  it('does not stringify metadata in the audit service payload', async () => {
    const createSpy = vi
      .spyOn(AuditEventModel, 'create')
      .mockResolvedValue({} as never);

    await writeAuditEvent({
      eventType: 'ORDER_CREATED',
      actorId: 'actor-1',
      entityType: 'ORDER',
      entityId: 'order-1',
      payloadHash: 'hash-1',
      metadata: {
        subtotal: 1250,
        emailChanged: true,
        previousValue: null,
        source: 'checkout',
      },
    });

    const payload = createSpy.mock.calls[0]?.[0] as {
      metadata: Map<string, unknown>;
    };

    expect(payload.metadata.get('subtotal')).toBe(1250);
    expect(payload.metadata.get('emailChanged')).toBe(true);
    expect(payload.metadata.get('previousValue')).toBeNull();
    expect(payload.metadata.get('source')).toBe('checkout');
  });
});
