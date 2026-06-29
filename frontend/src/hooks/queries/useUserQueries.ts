import { useQuery } from "@tanstack/react-query";
import { userApi } from "@/api/user.api";
import { queryKeys } from "@/utils/queryKeys";

export function useUserProfileQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.users.profile(),
    queryFn: () => userApi.getMe(),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}
