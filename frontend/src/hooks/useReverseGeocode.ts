import { useCallback, useState } from 'react';
import { apiClient } from '@/api/axios';
import { unwrapEnvelope } from '@/api/helpers';
import type { ApiEnvelope } from '@/types';

export interface GeolocationResult {
  pincode: string | null;
  state: string | null;
  district: string | null;
  city: string | null;
}

type GeolocationStatus = 'idle' | 'requesting' | 'fetching' | 'success' | 'error';

interface UseReverseGeocodeResult {
  requestLocation: () => Promise<GeolocationResult | null>;
  status: GeolocationStatus;
  error: string | null;
  isSupported: boolean;
}

export function useReverseGeocode(): UseReverseGeocodeResult {
  const [status, setStatus] = useState<GeolocationStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const isSupported = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  const requestLocation = useCallback(async (): Promise<GeolocationResult | null> => {
    if (!isSupported) {
      setError('Geolocation is not supported by your browser.');
      setStatus('error');
      return null;
    }

    // Reset so repeated clicks don't show stale 'success' state
    setStatus('idle');
    setError(null);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    setStatus('requesting');

    let coords: GeolocationCoordinates;
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          timeout: 10000,
          maximumAge: 60000,
        });
      });
      coords = position.coords;
    } catch (err) {
      const geoError = err as GeolocationPositionError;
      const messages: Record<number, string> = {
        1: 'Location access denied. Please allow location permission and try again.',
        2: 'Unable to determine your location. Please try again or fill in manually.',
        3: 'Location request timed out. Please try again.',
      };
      setError(messages[geoError.code] ?? 'Could not get your location.');
      setStatus('error');
      return null;
    }

    setStatus('fetching');
    try {
      const response = await apiClient.get<ApiEnvelope<GeolocationResult>>(
        `/location/reverse?lat=${coords.latitude}&lon=${coords.longitude}`
      );
      const result = unwrapEnvelope(response.data);
      setStatus('success');
      return result;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Geocode failed';
      setError(
        message.toLowerCase().includes('outside india')
          ? 'Your location appears to be outside India.'
          : 'Could not fetch your address. Please fill in manually.'
      );
      setStatus('error');
      return null;
    }
  }, [isSupported]);

  return { requestLocation, status, error, isSupported };
}
