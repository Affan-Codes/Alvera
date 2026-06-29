import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { motion } from "framer-motion";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface SegmentedOtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  length?: number;
  className?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  onComplete?: (value: string) => void;
}

function sanitizeOtp(value: string): string {
  return value.replace(/\D/g, "");
}

export function SegmentedOtpInput({
  value,
  onChange,
  disabled,
  length = 6,
  className,
  autoFocus,
  ariaLabel = "One-time passcode",
  ariaDescribedBy,
  onComplete,
}: SegmentedOtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const digits = Array.from({ length }, (_, index) => value[index] ?? "");

  const focusInput = (index: number) => {
    const element = inputRefs.current[index];
    if (element) {
      element.focus();
      element.select();
    }
  };

  const commitDigits = (nextDigits: string[]) => {
    const nextValue = nextDigits.join("").slice(0, length);
    onChange(nextValue);
    if (nextValue.length === length && onComplete) {
      onComplete(nextValue);
    }
  };

  const handleChange = (index: number, rawValue: string) => {
    const sanitized = sanitizeOtp(rawValue);
    const nextDigits = [...digits];

    if (!sanitized) {
      nextDigits[index] = "";
      commitDigits(nextDigits);
      return;
    }

    if (sanitized.length === 1) {
      nextDigits[index] = sanitized;
      commitDigits(nextDigits);
      if (index < length - 1) {
        focusInput(index + 1);
      }
      return;
    }

    for (let cursor = index; cursor < length; cursor += 1) {
      nextDigits[cursor] = sanitized[cursor - index] ?? "";
    }
    commitDigits(nextDigits);
    focusInput(Math.min(index + sanitized.length - 1, length - 1));
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      const nextDigits = [...digits];
      nextDigits[index - 1] = "";
      commitDigits(nextDigits);
      focusInput(index - 1);
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowLeft" && index > 0) {
      focusInput(index - 1);
      event.preventDefault();
      return;
    }

    if (event.key === "ArrowRight" && index < length - 1) {
      focusInput(index + 1);
      event.preventDefault();
    }
  };

  const handlePaste = (index: number, event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = sanitizeOtp(event.clipboardData.getData("text")).slice(0, length - index);
    if (!pasted) return;
    event.preventDefault();
    const nextDigits = [...digits];
    for (let cursor = index; cursor < length; cursor += 1) {
      nextDigits[cursor] = pasted[cursor - index] ?? "";
    }
    commitDigits(nextDigits);
    focusInput(Math.min(index + pasted.length - 1, length - 1));
  };

  return (
    <div className={cn("flex items-center gap-3", className)} role="group" aria-label={ariaLabel}>
      {digits.map((digit, index) => (
        <motion.div
          key={`${index}-${digits[index] ? "filled" : "empty"}`}
          animate={digits[index] ? { scale: [1, 1.08, 1] } : { scale: 1 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
        >
          <Input
            ref={(element) => {
              inputRefs.current[index] = element;
            }}
            value={digit}
            disabled={disabled}
            maxLength={1}
            autoFocus={Boolean(autoFocus) && index === 0}
            autoComplete={index === 0 ? "one-time-code" : "off"}
            inputMode="numeric"
            pattern="[0-9]*"
            aria-label={`OTP digit ${index + 1}`}
            aria-describedby={ariaDescribedBy}
            className={cn(
              "h-[52px] w-[48px] rounded-xl border text-center text-lg tracking-[0.14em] transition-all duration-150",
              !digits[index] && focusedIndex !== index && "bg-[var(--color-otp-cell-empty)] border-border",
              digits[index] &&
                focusedIndex !== index &&
                "border-[var(--color-border-strong)] bg-[var(--color-brand-primary-subtle)] font-semibold",
              focusedIndex === index &&
                "border-[var(--color-otp-cell-focused-border)] bg-[var(--color-otp-cell-focused-bg)] ring-2 ring-ring/30"
            )}
            onFocus={(event) => {
              setFocusedIndex(index);
              event.currentTarget.select();
            }}
            onBlur={() => setFocusedIndex(null)}
            onChange={(event) => handleChange(index, event.target.value)}
            onKeyDown={(event) => handleKeyDown(index, event)}
            onPaste={(event) => handlePaste(index, event)}
          />
        </motion.div>
      ))}
    </div>
  );
}
