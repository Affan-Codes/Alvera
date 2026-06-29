import { Skeleton } from "@/components/ui/skeleton";

type SkeletonVariant = "home" | "product" | "orders" | "default";

export function PageSkeleton({ variant = "default" }: { variant?: SkeletonVariant }) {
  if (variant === "product") {
    return (
      <div className="animate-in fade-in duration-300">
        {/* Product hero bar skeleton */}
        <div className="border-b border-border/40 bg-[var(--color-surface-canvas)] px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl space-y-5">
            <Skeleton className="h-5 w-28 rounded-full" />
            <Skeleton className="h-20 w-3/4 rounded-2xl lg:h-28" />
            <div className="flex items-center gap-4">
              <Skeleton className="h-px w-12" />
              <Skeleton className="h-4 w-40 rounded-full" />
            </div>
          </div>
        </div>
        {/* Product detail skeleton */}
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[1.08fr_0.92fr]">
            <Skeleton className="aspect-[3/4] w-full rounded-[1.8rem]" />
            <div className="space-y-6">
              <Skeleton className="h-8 w-full rounded-2xl" />
              <Skeleton className="h-4 w-full rounded-xl" />
              <Skeleton className="h-4 w-3/4 rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-16 rounded-full" />
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-10 w-16 rounded-xl" />
                  ))}
                </div>
              </div>
              <Skeleton className="h-14 w-full rounded-2xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (variant === "orders") {
    return (
      <div className="animate-in fade-in duration-300 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Hero header skeleton */}
        <div className="relative mb-8 overflow-hidden border-b border-border/30 pb-8">
          <div className="space-y-3">
            <Skeleton className="h-3 w-20 rounded-full" />
            <Skeleton className="h-14 w-64 rounded-2xl sm:h-16" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-px w-8" />
              <Skeleton className="h-4 w-48 rounded-full" />
            </div>
          </div>
        </div>

        {/* Two-column grid skeleton */}
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: card-based journal skeleton */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1 pb-1">
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-3 w-8 rounded-full" />
            </div>
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-4 rounded-[1.6rem] border border-border/30 bg-card/60 p-5"
              >
                <Skeleton className="h-[72px] w-[56px] shrink-0 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <Skeleton className="h-5 w-36 rounded-lg" />
                    <Skeleton className="h-5 w-20 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-28 rounded-full" />
                  <Skeleton className="h-6 w-24 rounded-lg" />
                </div>
              </div>
            ))}
          </div>

          {/* Right: detail panel skeleton (desktop only) */}
          <div className="hidden lg:block rounded-[1.8rem] border border-border/50 overflow-hidden">
            <div className="border-b border-border/30 px-6 py-4">
              <Skeleton className="h-5 w-40 rounded-lg" />
            </div>
            <div className="p-6 space-y-8">
              <div className="space-y-2">
                <Skeleton className="h-3 w-20 rounded-full" />
                <Skeleton className="h-7 w-48 rounded-xl" />
                <Skeleton className="h-3 w-32 rounded-full" />
              </div>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border/20" />
                <Skeleton className="h-2 w-2 rounded-full" />
                <div className="h-px flex-1 bg-border/20" />
              </div>
              <div className="space-y-3">
                <Skeleton className="h-3 w-24 rounded-full" />
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 w-full rounded-xl" />
                ))}
              </div>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border/20" />
                <Skeleton className="h-2 w-2 rounded-full" />
                <div className="h-px flex-1 bg-border/20" />
              </div>
              <Skeleton className="h-28 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-300">
      <div className="border-b border-border/40 bg-[var(--color-surface-canvas)] px-4 py-16 sm:px-6 lg:min-h-[70vh] lg:px-8 lg:py-24">
        <div className="mx-auto max-w-7xl space-y-8">
          <Skeleton className="h-5 w-36 rounded-full" />
          <div className="space-y-4">
            <Skeleton className="h-20 w-3/4 rounded-2xl sm:h-28 lg:h-36" />
            <Skeleton className="h-20 w-1/2 rounded-2xl sm:h-28 lg:h-36" />
          </div>
          <Skeleton className="h-4 w-96 max-w-full rounded-xl" />
          <div className="flex gap-3">
            <Skeleton className="h-12 w-44 rounded-full" />
            <Skeleton className="h-12 w-36 rounded-full" />
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 space-y-3">
          <Skeleton className="h-3 w-20 rounded-full" />
          <Skeleton className="h-12 w-64 rounded-2xl" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="aspect-[3/4] w-full rounded-[1.4rem]" />
              <Skeleton className="h-3 w-16 rounded-full" />
              <Skeleton className="h-5 w-full rounded-lg" />
              <Skeleton className="h-4 w-20 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
