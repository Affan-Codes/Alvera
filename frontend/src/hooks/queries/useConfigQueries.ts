import { useQuery } from "@tanstack/react-query";
import { configApi } from "@/api/config.api";
import { queryKeys } from "@/utils/queryKeys";

export function useCheckoutConfigQuery() {
  return useQuery({
    queryKey: queryKeys.config.checkout(),
    queryFn: () => configApi.getCheckoutConfig(),
    staleTime: 5 * 60 * 1000,
  });
}
