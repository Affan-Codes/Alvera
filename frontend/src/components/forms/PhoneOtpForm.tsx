import { useEffect, useState } from "react";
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
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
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

interface PhoneOtpFormProps {
  onSendOtp: (phone: string) => Promise<void>;
  onResendOtp?: (phone: string) => Promise<void>;
  onVerifyOtp: (payload: { phone: string; otp: string }) => Promise<void>;
  isOTPComplete?: (value: string) => void;
  isSending?: boolean;
  isVerifying?: boolean;
  resendCooldownMs?: number;
  defaultPhone?: string;
  disablePhoneEdit?: boolean;
}

export function PhoneOtpForm({
  onSendOtp,
  onResendOtp,
  onVerifyOtp,
  isOTPComplete,
  isSending,
  isVerifying,
  resendCooldownMs = 30_000,
  defaultPhone,
  disablePhoneEdit,
}: PhoneOtpFormProps) {
  const otpHelpId = "phone-verify-otp-help";
  const [sentPhone, setSentPhone] = useState<string | null>(null);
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
    defaultValues: { phone: defaultPhone ?? "" },
  });
  const otpForm = useForm<z.infer<typeof otpSchema>>({
    resolver: zodResolver(otpSchema),
    mode: "onSubmit",
    reValidateMode: "onBlur",
    defaultValues: { otp: "" },
  });

  const isSendingOtp = Boolean(isSending) || isResendPending;
  const isVerifyingOtp = Boolean(isVerifying);
  const shouldDisableSend = isSendingOtp || isVerifyingOtp;
  const shouldDisableVerify = isSendingOtp || isVerifyingOtp;
  const shouldDisableResend = shouldDisableSend || resendCountdown > 0;
  const shouldDisablePhoneEdit = Boolean(disablePhoneEdit) || shouldDisableSend;

  useEffect(() => {
    if (!defaultPhone) return;
    phoneForm.setValue("phone", defaultPhone, { shouldDirty: false });
  }, [defaultPhone, phoneForm]);

  return (
    <AnimatePresence mode="wait" initial={false}>
      {!sentPhone ? (
        <motion.div
          key="phone-verify-request"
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
              onSubmit={phoneForm.handleSubmit(async ({ phone }) => {
                if (shouldDisableSend) return;
                await onSendOtp(phone);
                setSentPhone(phone);
                startCooldown();
              })}
              className="mt-4 space-y-4"
            >
              <FormField
                control={phoneForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number</FormLabel>
                    <FormControl>
                      <Input
                        placeholder="+91 9999999999"
                        disabled={shouldDisablePhoneEdit}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>We'll send a 6-digit code to this number.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <AuthButtonMotion disabled={shouldDisableSend} className="w-full">
                <Button type="submit" className="h-11 w-full" disabled={shouldDisableSend}>
                  {isSendingOtp ? "Sending..." : "Send Code"}
                </Button>
              </AuthButtonMotion>
            </form>
          </Form>
        </motion.div>
      ) : (
        <motion.div
          key="phone-verify-code"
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
              onSubmit={otpForm.handleSubmit(async ({ otp }) => {
                if (shouldDisableVerify) return;
                await onVerifyOtp({ phone: sentPhone, otp });
              })}
              className="mt-4 space-y-4"
            >
              <PhoneConfirmChip
                phone={sentPhone}
                onEdit={() => {
                  setSentPhone(null);
                  resetCooldown();
                  otpForm.reset();
                }}
                disabled={shouldDisableSend || disablePhoneEdit}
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
                        disabled={shouldDisableVerify}
                        className="justify-center"
                        autoFocus
                        ariaDescribedBy={otpHelpId}
                      />
                    </FormControl>
                    <FormDescription id={otpHelpId}>Paste works too.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex flex-wrap gap-2">
                <AuthButtonMotion disabled={shouldDisableVerify} className="min-w-[9rem] flex-1">
                  <Button type="submit" className="h-11 w-full" disabled={shouldDisableVerify}>
                    {isVerifyingOtp ? "Verifying..." : "Verify"}
                  </Button>
                </AuthButtonMotion>
                <Button
                  type="button"
                  variant="outline"
                  className="min-w-[9rem] h-11 flex-1"
                  disabled={shouldDisableResend}
                  onClick={() => {
                    if (shouldDisableResend) return;
                    if (!sentPhone) return;
                    const resend = onResendOtp ?? onSendOtp;
                    void runResend(() => resend(sentPhone)).catch(() => undefined);
                  }}
                >
                  {resendCountdown > 0 ? `Resend in ${resendCountdown}s` : "Resend"}
                </Button>
              </div>
            </form>
          </Form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
