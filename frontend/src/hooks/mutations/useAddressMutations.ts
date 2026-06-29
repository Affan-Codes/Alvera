import { useMutation, useQueryClient } from '@tanstack/react-query';
import { addressApi } from '@/api/address.api';
import { queryKeys } from '@/utils/queryKeys';
import { toast } from '@/utils/toast';
import { getErrorMessage } from '@/utils/errors';
import type { Address, CreateAddressPayload } from '@/types';

export function useCreateAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAddressPayload) => addressApi.createAddress(payload),
    onSuccess: async () => {
      toast.success('Address saved', 'Your address is ready for checkout.');
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
    },
  });
}

export function useUpdateAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CreateAddressPayload> }) =>
      addressApi.updateAddress(id, payload),
    onSuccess: async () => {
      toast.success('Address updated');
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
    },
  });
}

export function useSetDefaultAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressApi.setDefaultAddress(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.addresses.list() });
      const previous = queryClient.getQueryData<Address[]>(queryKeys.addresses.list());
      queryClient.setQueryData<Address[]>(queryKeys.addresses.list(), (old = []) =>
        old.map((addr) => ({ ...addr, isDefault: addr.id === id }))
      );
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKeys.addresses.list(), context.previous);
      }
      toast.error('Update failed', 'Could not set default address. Please refresh.');
    },
    onSuccess: async () => {
      toast.success('Default address updated');
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
    },
  });
}

export function useDeleteAddressMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => addressApi.deleteAddress(id),
    onSuccess: async () => {
      toast.success('Address removed');
      await queryClient.invalidateQueries({ queryKey: queryKeys.addresses.all });
    },
    onError: (error) => {
      toast.error('Deletion failed', getErrorMessage(error, 'Could not delete address.'));
    },
  });
}
