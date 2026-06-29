import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useOtpCooldown } from "@/hooks/useOtpCooldown";
import { SegmentedOtpInput } from "@/components/auth/SegmentedOtpInput";
import { AuthButtonMotion } from "@/components/auth/AuthButtonMotion";
import { AuthStepIndicator } from "@/components/auth/AuthStepIndicator";
import { PhoneConfirmChip } from "@/components/auth/PhoneConfirmChip";
import { AUTH_EASE } from "@/utils/motion";

const phoneSchema = z.object({
  phone: z.string().min(10, "Enter a valid phone number").max(20, "Enter a valid phone number"),
});

const otpSchema = z.object({
  otp: z.string().length(6, "Enter the 6-digit OTP"),
});

interface LoginOtpFormProps {
  onRequestOtp: (phone: string) => Promise<void>;
  onSubmit: (payload: { phone: string; otp: string }) => Promise<void>;
  isOTPComplete?: (value: string) => void;
  isRequesting?: boolean;
  isSubmitting?: boolean;
  resendCooldownMs?: number;
}

export function LoginOtpForm({
  onRequestOtp,
  onSubmit,
  isOTPComplete,
  isRequesting,
  isSubmitting,
  resendCooldownMs = 30_000,
}: LoginOtpFormProps) {
  const otpHelpId = "login-otp-help";
  const [phone, setPhone] = useState<string | null>(null);
  const {
    resendCountdown,
    isResendPending,
    startCooldown,
    resetCooldown,
    runResend,
  } = useOtpCooldown(resendCooldownMs);
  const phoneForm = useForm<z.infer<typeof phoneSchema>>({
    resolver: zodResolver(phoneSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: { phone: "" },
  });
  const otpForm = useForm<z.infer<typeof otpSchema>>({
    resolver: zodResolver(otpSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: { otp: "" },
  });

  const requestPending = Boolean(isRequesting);
  const submitPending = Boolean(isSubmitting);
  const isBusy = requestPending || submitPending || isResendPending;

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!phone ? (
        <motion.div
          key="otp-phone-step"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: AUTH_EASE }}
        >
          <AuthStepIndicator
            currentStep={1}
            totalSteps={2}
            labels={["Phone Number", "Verification Code"]}
          />
          <Form {...phoneForm}>
            <form
              className="mt-5 space-y-5"
              onSubmit={phoneForm.handleSubmit(async ({ phone: nextPhone }) => {
                if (isBusy) return;
                await onRequestOtp(nextPhone);
                setPhone(nextPhone);
                startCooldown();
              })}
            >
              <FormField
                control={phoneForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input placeholder="+91 9999999999" autoComplete="tel" {...field} />
                    </FormControl>
                    <FormDescription>
                      We'll send a 6-digit code to this number.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <AuthButtonMotion disabled={isBusy} className="w-full">
                <Button type="submit" className="h-11 w-full" disabled={isBusy}>
                  {requestPending ? "Sending..." : "Send code"}
                </Button>
              </AuthButtonMotion>
            </form>
          </Form>
        </motion.div>
      ) : (
        <motion.div
          key="otp-code-step"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.3, ease: AUTH_EASE }}
        >
          <AuthStepIndicator
            currentStep={2}
            totalSteps={2}
            labels={["Phone Number", "Verification Code"]}
          />
          <Form {...otpForm}>
            <form
              className="mt-5 space-y-5"
              onSubmit={otpForm.handleSubmit(async ({ otp }) => {
                if (isBusy) return;
                await onSubmit({ phone, otp });
              })}
            >
              <PhoneConfirmChip
                phone={phone}
                onEdit={() => {
                  setPhone(null);
                  resetCooldown();
                  otpForm.reset();
                }}
                disabled={isBusy}
              />
              <FormField
                control={otpForm.control}
                name="otp"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Verification Code</FormLabel>
                    <FormControl>
                      <SegmentedOtpInput
                        value={field.value}
                        onChange={field.onChange}
                        onComplete={isOTPComplete}
                        disabled={isBusy}
                        className="justify-center"
                        autoFocus
                        ariaDescribedBy={otpHelpId}
                      />
                    </FormControl>
                    <FormDescription id={otpHelpId}>
                      Enter the 6-digit code. Paste is supported.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-wrap gap-2">
                <AuthButtonMotion disabled={isBusy} className="min-w-[9rem] flex-1">
                  <Button type="submit" className="h-11 w-full" disabled={isBusy}>
                    {submitPending ? "Signing in..." : "Sign me in"}
                  </Button>
                </AuthButtonMotion>
                <Button
                  type="button"
                  variant="outline"
                  className="min-w-[9rem] h-11 flex-1"
                  disabled={isBusy || resendCountdown > 0}
                  onClick={() => {
                    if (isBusy || resendCountdown > 0) return;
                    void runResend(() => onRequestOtp(phone)).catch(() => undefined);
                  }}
                >
                  {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : "Resend code"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {resendCountdown > 0
                  ? `Another code on the way in ${resendCountdown}s.`
                  : "Didn't get a code? Request a new one."}
              </p>
            </form>
          </Form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
