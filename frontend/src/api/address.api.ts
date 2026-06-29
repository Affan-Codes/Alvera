import type { ApiEnvelope, Address, CreateAddressPayload } from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export const addressApi = {
  async listMyAddresses(): Promise<Address[]> {
    const response = await apiClient.get<ApiEnvelope<Address[]>>("/users/me/addresses");
    return unwrapEnvelope(response.data);
  },

  async createAddress(payload: CreateAddressPayload): Promise<Address> {
    const response = await apiClient.post<ApiEnvelope<Address>>(
      "/users/me/addresses",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async updateAddress(id: string, payload: Partial<CreateAddressPayload>): Promise<Address> {
    const response = await apiClient.patch<ApiEnvelope<Address>>(
      `/users/me/addresses/${id}`,
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async setDefaultAddress(id: string): Promise<Address> {
    const response = await apiClient.patch<ApiEnvelope<Address>>(
      `/users/me/addresses/${id}/default`,
      {}
    );
    return unwrapEnvelope(response.data);
  },

  async deleteAddress(id: string): Promise<void> {
    await apiClient.delete(`/users/me/addresses/${id}`);
  },
};
