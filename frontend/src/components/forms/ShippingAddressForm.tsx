import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ShippingAddress } from "@/types";

const phoneRegex = /^\+?[1-9]\d{7,14}$/;
const pincodeRegex = /^\d{6}$/;

const shippingSchema = z.object({
  fullName: z.string().min(2, "Name is required").max(120),
  phone: z
    .string()
    .regex(phoneRegex, "Use international format e.g. +919876543210"),
  line1: z.string().min(3, "Address is required").max(200),
  line2: z.string().max(200).optional(),
  city: z.string().min(2, "City is required").max(120),
  state: z.string().min(2, "State is required").max(120),
  pincode: z.string().regex(pincodeRegex, "Must be a 6-digit pincode"),
  country: z.string().min(2).max(3).default("IN"),
});

type ShippingAddressFormInput = z.input<typeof shippingSchema>;
type ShippingAddressFormValues = z.output<typeof shippingSchema>;

interface ShippingAddressFormProps {
  defaultValues?: ShippingAddress | null;
  onSubmit: (payload: ShippingAddress) => void;
  disabled?: boolean;
}

export function ShippingAddressForm({
  defaultValues,
  onSubmit,
  disabled,
}: ShippingAddressFormProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ShippingAddressFormInput, undefined, ShippingAddressFormValues>({
    resolver: zodResolver(shippingSchema),
    defaultValues: defaultValues
      ? {
          ...defaultValues,
          line2: defaultValues.line2 ?? "",
          country: defaultValues.country ?? "IN",
        }
      : {
          fullName: "",
          phone: "",
          line1: "",
          line2: "",
          city: "",
          state: "",
          pincode: "",
          country: "IN",
        },
  });

  function handleFormSubmit(values: ShippingAddressFormValues) {
    onSubmit({
      ...values,
      line2: values.line2?.trim() ? values.line2.trim() : null,
      country: values.country ?? "IN",
    });
  }

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm">
          <span>Full Name</span>
          <Input disabled={disabled} {...register("fullName")} />
          {errors.fullName ? (
            <span className="text-xs text-destructive">{errors.fullName.message}</span>
          ) : null}
        </label>
        <label className="space-y-1 text-sm">
          <span>Phone</span>
          <Input disabled={disabled} {...register("phone")} />
          {errors.phone ? (
            <span className="text-xs text-destructive">{errors.phone.message}</span>
          ) : null}
        </label>
        <label className="space-y-1 text-sm">
          <span>Pincode</span>
          <Input disabled={disabled} {...register("pincode")} />
          {errors.pincode ? (
            <span className="text-xs text-destructive">{errors.pincode.message}</span>
          ) : null}
        </label>
      </div>

      <label className="space-y-1 text-sm">
        <span>Address Line 1</span>
        <Input disabled={disabled} {...register("line1")} />
        {errors.line1 ? <span className="text-xs text-destructive">{errors.line1.message}</span> : null}
      </label>

      <label className="space-y-1 text-sm">
        <span>Address Line 2</span>
        <Input disabled={disabled} {...register("line2")} />
        {errors.line2 ? <span className="text-xs text-destructive">{errors.line2.message}</span> : null}
      </label>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="space-y-1 text-sm">
          <span>City</span>
          <Input disabled={disabled} {...register("city")} />
          {errors.city ? <span className="text-xs text-destructive">{errors.city.message}</span> : null}
        </label>
        <label className="space-y-1 text-sm">
          <span>State</span>
          <Input disabled={disabled} {...register("state")} />
          {errors.state ? (
            <span className="text-xs text-destructive">{errors.state.message}</span>
          ) : null}
        </label>
        <div className="space-y-1 text-sm">
          <span>Country</span>
          <Controller
            control={control}
            name="country"
            render={({ field }) => (
              <Select
                value={field.value ?? "IN"}
                onValueChange={field.onChange}
                disabled={disabled}
              >
                <SelectTrigger>
                  <SelectValue placeholder="IN" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="IN">India (IN)</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          {errors.country ? (
            <span className="text-xs text-destructive">{errors.country.message}</span>
          ) : null}
        </div>
      </div>

      <Button type="submit" disabled={disabled}>
        Continue to Review
      </Button>
    </form>
  );
}
