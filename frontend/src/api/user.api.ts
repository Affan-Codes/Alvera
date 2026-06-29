import type { ApiEnvelope } from "@/types";
import { apiClient } from "@/api/axios";
import { unwrapEnvelope } from "@/api/helpers";

export interface UpdateProfilePayload {
  name?: string;
  email?: string;
  phone?: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface UpdateAvatarPayload {
  avatarUrl: string;
  avatarPublicId: string;
}

export interface AvatarUploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  transformation: string;
  signature: string;
  expiresAt: number;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: "CUSTOMER" | "ADMIN";
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  avatarUrl: string | null;
  hasPassword: boolean;
  createdAt: string;
}

export const userApi = {
  async getMe(): Promise<UserProfile> {
    const response = await apiClient.get<ApiEnvelope<UserProfile>>("/users/me");
    return unwrapEnvelope(response.data);
  },

  async updateMe(payload: UpdateProfilePayload): Promise<UserProfile> {
    const response = await apiClient.patch<ApiEnvelope<UserProfile>>("/users/me", payload);
    return unwrapEnvelope(response.data);
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    const response = await apiClient.patch<ApiEnvelope<{ message: string }>>(
      "/users/me/change-password",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async getAvatarUploadSignature(): Promise<AvatarUploadSignature> {
    const response = await apiClient.post<ApiEnvelope<AvatarUploadSignature>>(
      "/users/me/avatar/upload-signature",
      {}
    );
    return unwrapEnvelope(response.data);
  },

  async updateAvatar(payload: UpdateAvatarPayload): Promise<UserProfile> {
    const response = await apiClient.patch<ApiEnvelope<UserProfile>>(
      "/users/me/avatar",
      payload
    );
    return unwrapEnvelope(response.data);
  },

  async deleteAvatar(): Promise<UserProfile> {
    const response = await apiClient.delete<ApiEnvelope<UserProfile>>("/users/me/avatar");
    return unwrapEnvelope(response.data);
  },
};
