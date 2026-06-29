export interface AuditEvent {
  eventType: string;
  actorId: string;
  entityType:
    | 'ORDER'
    | 'PAYMENT'
    | 'REFUND'
    | 'SHIPMENT'
    | 'COUPON'
    | 'AUTH'
    | 'WEBHOOK'
    | 'REVIEW'
    | 'USER'
    | 'PRODUCT'
    | 'PRODUCT_VARIANT'
    | 'INVENTORY';
  entityId: string;
  payloadHash: string;
  metadata: Record<string, string | number | boolean | null>;
}
