import type { ShipmentStatus } from "@/types/enums";

export interface Shipment {
  _id: string;
  orderId: string;
  provider: string;
  providerShipmentId?: string;
  awbCode?: string;
  trackingUrl?: string;
  status: ShipmentStatus;
  lastProviderPayloadHash?: string;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShipmentResponse {
  shipment: Shipment | null;
}
