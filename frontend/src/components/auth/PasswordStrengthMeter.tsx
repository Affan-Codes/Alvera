import { CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { AUTH_SPRING } from "@/utils/motion";

interface PasswordStrengthMeterProps {
  password: string;
}

interface PasswordCriterion {
  label: string;
  met: boolean;
}

function getPasswordCriteria(password: string): PasswordCriterion[] {
  return [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "One uppercase letter", met: /[A-Z]/.test(password) },
    { label: "One lowercase letter", met: /[a-z]/.test(password) },
    { label: "One number", met: /[0-9]/.test(password) },
    { label: "One special character", met: /[^A-Za-z0-9]/.test(password) },
  ];
}

function getStrengthLabel(password: string, metCount: number): string {
  if (!password) return "Not set";
  if (metCount <= 1) return "Weak";
  if (metCount === 2) return "Fair";
  if (metCount <= 4) return "Good";
  return "Strong";
}

function getFilledToneClass(metCount: number): string {
  if (metCount <= 1) return "bg-[var(--color-strength-weak)]";
  if (metCount === 2) return "bg-[var(--color-strength-fair)]";
  if (metCount <= 4) return "bg-[var(--color-strength-good)]";
  return "bg-[var(--color-strength-strong)]";
}

function getStrengthLabelClass(password: string, metCount: number): string {
  if (!password) return "text-muted-foreground";
  if (metCount <= 1) return "text-[var(--color-strength-weak)]";
  if (metCount === 2) return "text-[var(--color-strength-fair)]";
  if (metCount <= 4) return "text-[var(--color-strength-good)]";
  return "text-[var(--color-strength-strong)]";
}

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
  const criteria = getPasswordCriteria(password);
  const metCount = criteria.filter((item) => item.met).length;
  const strengthLabel = getStrengthLabel(password, metCount);
  const filledToneClass = getFilledToneClass(metCount);

  return (
    <div className="space-y-2 rounded-xl border border-border/80 bg-muted/20 p-3.5">
      <div className="flex items-center justify-between">
        <p className="text-xs tracking-[0.16em] text-muted-foreground uppercase">Password strength</p>
        <p className={cn("text-xs font-semibold", getStrengthLabelClass(password, metCount))}>
          {strengthLabel}
        </p>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 rounded-full transition-colors duration-300",
              index < metCount ? filledToneClass : "bg-border"
            )}
          />
        ))}
      </div>
      <ul className="grid gap-1 text-xs">
        {criteria.map((item) => (
          <li
            key={item.label}
            className={cn(
              "flex items-center gap-2",
              item.met ? "text-[var(--color-strength-strong)]" : "text-muted-foreground"
            )}
          >
            {item.met ? (
              <motion.span
                key={`${item.label}-met`}
                initial={{ scale: 0.7, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={AUTH_SPRING}
              >
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              </motion.span>
            ) : (
              <span className="inline-flex h-3 w-3 items-center justify-center">-</span>
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
