import { orderApi } from "@/api/order.api";
import { shipmentApi } from "@/api/shipment.api";

export const orderService = {
  listMyOrders: (page?: number, limit?: number) => orderApi.listMyOrders(page, limit),
  getOrder: (orderId: string) => orderApi.getOrder(orderId),
  cancelOrder: (orderId: string) => orderApi.cancelOrder(orderId),
  getOrderTimeline: (orderId: string) => orderApi.getOrderTimeline(orderId),
  requestReturn: (orderId: string) => orderApi.requestReturn(orderId),
  getShipment: (orderId: string) => shipmentApi.getShipment(orderId),
};
