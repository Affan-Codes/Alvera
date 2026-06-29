interface CheckoutStepperProps {
  currentStep: 1 | 2 | 3;
}

const steps = [
  { id: 1, label: "Address" },
  { id: 2, label: "Review" },
  { id: 3, label: "Payment" },
] as const;

export function CheckoutStepper({ currentStep }: CheckoutStepperProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {steps.map((step, index) => {
        const isComplete = step.id < currentStep;
        const isActive = step.id === currentStep;
        const circleClass = isComplete || isActive
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border text-muted-foreground";
        const labelClass = isActive
          ? "text-foreground"
          : "text-muted-foreground";
        const connectorClass = isComplete ? "bg-primary" : "bg-border/60";

        return (
          <div key={step.id} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${circleClass}`}
            >
              {step.id}
            </div>
            <span className={`text-[11px] uppercase tracking-[0.14em] ${labelClass}`}>
              {step.label}
            </span>
            {index < steps.length - 1 ? (
              <div className={`h-px w-8 ${connectorClass}`} />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
