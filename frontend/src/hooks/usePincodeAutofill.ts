import { useCallback, useState } from 'react';
import { apiClient } from '@/api/axios';
import { unwrapEnvelope } from '@/api/helpers';
import type { ApiEnvelope } from '@/types';

export interface PincodeLocationResult {
  state: string;
  district: string;
  postOffices: string[];
}

interface UsePincodeAutofillResult {
  fetchPincodeData: (pincode: string) => Promise<PincodeLocationResult | null>;
  isFetching: boolean;
  error: string | null;
  clearError: () => void;
}

export function usePincodeAutofill(): UsePincodeAutofillResult {
  const [isFetching, setIsFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const fetchPincodeData = useCallback(
    async (pincode: string): Promise<PincodeLocationResult | null> => {
      if (!/^\d{6}$/.test(pincode)) return null;
      setIsFetching(true);
      setError(null);
      try {
        const response = await apiClient.get<ApiEnvelope<PincodeLocationResult>>(
          `/location/pincode/${pincode}`
        );
        return unwrapEnvelope(response.data);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Pincode lookup failed';
        setError(
          message.toLowerCase().includes('not found')
            ? 'Pincode not found - please fill in manually.'
            : 'Could not fetch location - please fill in manually.'
        );
        return null;
      } finally {
        setIsFetching(false);
      }
    },
    []
  );

  return { fetchPincodeData, isFetching, error, clearError };
}
