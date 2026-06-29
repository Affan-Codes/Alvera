export interface IdempotencyContext {
  key: string;
  route: string;
  userId: string;
  requestHash: string;
  recordId: string;
}
