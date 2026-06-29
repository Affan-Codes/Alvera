import { Fragment } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { AUTH_EASE, AUTH_SPRING } from "@/utils/motion";

interface AuthStepIndicatorProps {
  currentStep: number;
  totalSteps: number;
  labels: string[];
}

export function AuthStepIndicator({
  currentStep,
  totalSteps,
  labels,
}: AuthStepIndicatorProps) {
  const steps = Array.from({ length: totalSteps }, (_, index) => ({
    index,
    label: labels[index] ?? `Step ${index + 1}`,
  }));

  return (
    <div className="flex items-start justify-center">
      {steps.map((step) => {
        const stepNumber = step.index + 1;
        const isDone = stepNumber < currentStep;
        const isActive = stepNumber === currentStep;

        return (
          <Fragment key={`${step.label}-${stepNumber}`}>
            <div className="flex min-w-0 flex-col items-center">
              <motion.span
                className={cn(
                  "rounded-full",
                  isDone && "bg-[var(--color-step-done)]",
                  isActive && "bg-[var(--color-step-active)]",
                  !isDone && !isActive && "bg-[var(--color-step-inactive)]"
                )}
                animate={
                  isActive
                    ? { scale: 1.25, width: "0.625rem", height: "0.625rem" }
                    : { scale: 1, width: "0.5rem", height: "0.5rem" }
                }
                transition={AUTH_SPRING}
              />
              <span
                className={cn(
                  "mt-1.5 text-center text-[10px] tracking-[0.12em] uppercase",
                  isDone || isActive ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.label}
              </span>
            </div>
            {stepNumber < totalSteps ? (
              <div className="relative mx-2 mt-[4px] h-px flex-1 bg-[var(--color-step-line-inactive)]">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-[var(--color-step-line-active)]"
                  initial={{ width: "0%" }}
                  animate={{ width: currentStep > stepNumber ? "100%" : "0%" }}
                  transition={{ duration: 0.4, ease: AUTH_EASE }}
                />
              </div>
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
