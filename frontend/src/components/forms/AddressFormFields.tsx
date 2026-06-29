import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Control,
  type FieldValues,
  type Path,
  type UseFormSetValue,
  useWatch,
} from 'react-hook-form';
import { CheckCircle2, Loader2, Navigation } from 'lucide-react';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { INDIA_STATES, type IndiaState } from '@/constants/india-states';
import { usePincodeAutofill } from '@/hooks/usePincodeAutofill';
import { useReverseGeocode } from '@/hooks/useReverseGeocode';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/utils';

export interface AddressFormFieldValues extends FieldValues {
  pincode: string;
  state: IndiaState | '';
  district: string;
  city: string;
  line1: string;
  line2: string;
  landmark: string;
}

interface AddressFormFieldsProps<TFieldValues extends AddressFormFieldValues> {
  control: Control<TFieldValues>;
  setValue: UseFormSetValue<TFieldValues>;
  disabled?: boolean;
  showGpsButton?: boolean;
}

export function AddressFormFields<TFieldValues extends AddressFormFieldValues>({
  control,
  setValue,
  disabled,
  showGpsButton = true,
}: AddressFormFieldsProps<TFieldValues>) {
  const [gpsMissingPincode, setGpsMissingPincode] = useState(false);
  const gpsCitySetRef = useRef(false);

  const {
    fetchPincodeData,
    isFetching: isPincodeFetching,
    error: pincodeError,
    clearError: clearPincodeError,
  } = usePincodeAutofill();
  const {
    requestLocation,
    status: gpsStatus,
    error: gpsError,
    isSupported: isGpsSupported,
  } = useReverseGeocode();

  const pincodeValue = useWatch({
    control,
    name: 'pincode' as Path<TFieldValues>,
  }) as string | undefined;
  const debouncedPincode = useDebounce(pincodeValue, 700);

  const setAddressValue = useCallback(
    (name: keyof AddressFormFieldValues, value: string, shouldValidate = true) => {
      setValue(name as Path<TFieldValues>, value as never, { shouldValidate });
    },
    [setValue]
  );

  useEffect(() => {
    const normalizedPincode = debouncedPincode ?? '';
    if (!/^\d{6}$/.test(normalizedPincode)) {
      return;
    }

    void (async () => {
      const data = await fetchPincodeData(normalizedPincode);
      if (!data) return;

      setAddressValue('state', data.state);
      setAddressValue('district', data.district);

      if (!gpsCitySetRef.current && data.district) {
        setAddressValue('city', data.district);
      }
    })();
  }, [debouncedPincode, fetchPincodeData, setAddressValue]);

  useEffect(() => {
    if ((pincodeValue?.length ?? 0) < 6) {
      clearPincodeError();
      gpsCitySetRef.current = false;
    }
  }, [pincodeValue, clearPincodeError]);

  const handleGpsAutofill = useCallback(async () => {
    setGpsMissingPincode(false);
    const result = await requestLocation();
    if (!result) return;

    if (result.state) {
      setAddressValue('state', result.state);
    }
    if (result.district) {
      setAddressValue('district', result.district);
    }
    if (result.city) {
      setAddressValue('city', result.city);
      gpsCitySetRef.current = true;
    }

    if (result.pincode) {
      setAddressValue('pincode', result.pincode);
    } else {
      setGpsMissingPincode(true);
    }
  }, [requestLocation, setAddressValue]);

  const isGpsLoading = gpsStatus === 'requesting' || gpsStatus === 'fetching';
  const inputClass = cn(
    'border-border/60 bg-background/60 focus-visible:border-[var(--color-brand-primary)]',
    'focus-visible:ring-[var(--color-brand-primary)]/20'
  );
  const labelClass =
    'text-xs font-semibold uppercase tracking-widest text-muted-foreground';
  const optionalClass =
    'ml-1 normal-case tracking-normal font-normal text-muted-foreground/60';

  return (
    <div className="space-y-5">
      {showGpsButton && isGpsSupported && (
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || isGpsLoading}
            onClick={() => void handleGpsAutofill()}
            className="h-9 gap-2 border-[var(--color-brand-primary)]/40 text-[var(--color-brand-primary)] hover:bg-[var(--color-brand-primary)]/8 hover:text-[var(--color-brand-primary)]"
          >
            {isGpsLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Navigation className="h-3.5 w-3.5" />
            )}
            {gpsStatus === 'requesting'
              ? 'Requesting access...'
              : gpsStatus === 'fetching'
                ? 'Fetching address...'
                : 'Use current location'}
          </Button>
          <span className="text-xs text-muted-foreground">or fill in below</span>
        </div>
      )}

      {gpsError && (
        <p className="rounded-lg border border-[var(--color-border-error)] bg-[var(--color-state-error-subtle)] px-3 py-2 text-xs text-[var(--color-state-error)]">
          {gpsError}
        </p>
      )}

      {gpsMissingPincode && !gpsError && (
        <p className="rounded-lg border border-[var(--color-brand-secondary)]/30 bg-[var(--color-brand-secondary)]/8 px-3 py-2 text-xs text-muted-foreground">
          Location found - enter your 6-digit pincode below to confirm your locality.
        </p>
      )}

      <FormField
        control={control}
        name={'pincode' as Path<TFieldValues>}
        render={({ field }) => (
          <FormItem>
            <FormLabel className={labelClass}>Pincode</FormLabel>
            <FormControl>
              <div className="relative">
                <Input
                  placeholder="400001"
                  maxLength={6}
                  inputMode="numeric"
                  pattern="\d{6}"
                  className={cn(inputClass, 'pr-9 font-mono tracking-widest')}
                  disabled={disabled}
                  required
                  {...field}
                />
                {isPincodeFetching && (
                  <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--color-brand-primary)]" />
                )}
                {!isPincodeFetching &&
                  (pincodeValue?.length ?? 0) === 6 &&
                  !pincodeError && (
                    <CheckCircle2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-state-success)]" />
                  )}
              </div>
            </FormControl>
            {pincodeError && (
              <p className="mt-1 text-xs text-muted-foreground">{pincodeError}</p>
            )}
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          control={control}
          name={'state' as Path<TFieldValues>}
          render={({ field }) => (
            <FormItem>
              <FormLabel className={labelClass}>State</FormLabel>
              <Select
                disabled={disabled}
                onValueChange={(value) => {
                  field.onChange(value);
                  setValue('district' as Path<TFieldValues>, '' as never, {
                    shouldValidate: false,
                  });
                }}
                value={field.value ?? ''}
              >
                <FormControl>
                  <SelectTrigger className={inputClass} aria-required="true">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent className="max-h-64">
                  {INDIA_STATES.map((state) => (
                    <SelectItem key={state} value={state}>
                      {state}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={control}
          name={'district' as Path<TFieldValues>}
          render={({ field }) => (
            <FormItem>
              <FormLabel className={labelClass}>District</FormLabel>
              <FormControl>
                <Input
                  placeholder="Auto-filled from pincode"
                  className={inputClass}
                  disabled={disabled}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      <FormField
        control={control}
        name={'city' as Path<TFieldValues>}
        render={({ field }) => (
          <FormItem>
            <FormLabel className={labelClass}>City / Locality</FormLabel>
            <FormControl>
              <Input
                placeholder="e.g. Andheri East, Bandra, Colaba"
                className={inputClass}
                disabled={disabled}
                required
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={'line1' as Path<TFieldValues>}
        render={({ field }) => (
          <FormItem>
            <FormLabel className={labelClass}>Street Address</FormLabel>
            <FormControl>
              <Input
                placeholder="House no., building, street name"
                className={inputClass}
                disabled={disabled}
                required
                {...field}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          control={control}
          name={'line2' as Path<TFieldValues>}
          render={({ field }) => (
            <FormItem>
              <FormLabel className={labelClass}>
                Apartment / Floor <span className={optionalClass}>(optional)</span>
              </FormLabel>
              <FormControl>
                <Input
                  className={inputClass}
                  disabled={disabled}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={control}
          name={'landmark' as Path<TFieldValues>}
          render={({ field }) => (
            <FormItem>
              <FormLabel className={labelClass}>
                Landmark <span className={optionalClass}>(optional)</span>
              </FormLabel>
              <FormControl>
                <Input
                  placeholder="Nearby school, hospital..."
                  className={inputClass}
                  disabled={disabled}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>
    </div>
  );
}
