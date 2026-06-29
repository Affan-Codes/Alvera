export interface ReconciliationItem {
  entityId: string;
  action: 'NOOP' | 'UPDATED' | 'FAILED';
  message: string;
}

export interface ReconciliationResult {
  scope: 'PAYMENTS' | 'SHIPMENTS';
  scanned: number;
  updated: number;
  failed: number;
  items: ReconciliationItem[];
}
