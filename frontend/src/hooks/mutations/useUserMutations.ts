import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { userApi } from "@/api/user.api";
import type {
  ChangePasswordPayload,
  UpdateAvatarPayload,
  UpdateProfilePayload,
} from "@/api/user.api";
import { authSessionService } from "@/services/auth-session.service";
import { queryKeys } from "@/utils/queryKeys";
import { toast } from "@/utils/toast";

async function refreshProfileCaches(queryClient: QueryClient): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.auth.me() }),
    queryClient.invalidateQueries({ queryKey: queryKeys.users.profile() }),
  ]);
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => userApi.updateMe(payload),
    onSuccess: async () => {
      await refreshProfileCaches(queryClient);
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => userApi.changePassword(payload),
    onSuccess: () => {
      toast.success("Password changed", "Please sign in again with your new password.");
      setTimeout(() => {
        authSessionService.clearSession("expired");
      }, 1500);
    },
  });
}

export function useUpdateAvatarMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateAvatarPayload) => userApi.updateAvatar(payload),
    onSuccess: async () => {
      toast.success("Avatar updated");
      await refreshProfileCaches(queryClient);
    },
  });
}

export function useDeleteAvatarMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => userApi.deleteAvatar(),
    onSuccess: async () => {
      toast.success("Avatar removed");
      await refreshProfileCaches(queryClient);
    },
  });
}
