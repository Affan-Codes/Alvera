import { useQuery } from '@tanstack/react-query';
import { addressApi } from '@/api/address.api';
import { queryKeys } from '@/utils/queryKeys';

export function useAddressQuery(enabled = true) {
  return useQuery({
    queryKey: queryKeys.addresses.list(),
    queryFn: () => addressApi.listMyAddresses(),
    enabled,
    staleTime: 60 * 1000,
  });
}
