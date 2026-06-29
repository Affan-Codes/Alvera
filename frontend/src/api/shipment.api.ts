import type { ApiEnvelope, Shipment, ShipmentResponse } from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const shipmentApi = {
  async getShipment(orderId: string): Promise<Shipment | null> {
    const response = await apiClient.get<ApiEnvelope<ShipmentResponse>>(
      `/shipments/${orderId}`
    );
    return unwrapEnvelope(response.data).shipment;
  },
};
