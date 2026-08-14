import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  /** Visual shape of the placeholder */
  variant?: "list" | "table" | "cards" | "detail";
  /** Number of placeholder rows/cards */
  rows?: number;
  /** Number of columns (table variant) */
  columns?: number;
  className?: string;
}

/**
 * Standardized loading placeholders used across the app.
 * Purely presentational — no data logic.
 */
export const LoadingSkeleton = ({
  variant = "list",
  rows = 4,
  columns = 4,
  className,
}: LoadingSkeletonProps) => {
  if (variant === "table") {
    return (
      <div className={cn("space-y-3", className)} aria-busy="true">
        <div className="flex gap-3 border-b border-border pb-3">
          {[...Array(columns)].map((_, i) => (
            <Skeleton key={i} className="h-3 flex-1" />
          ))}
        </div>
        {[...Array(rows)].map((_, i) => (
          <div key={i} className="flex gap-3 items-center py-1.5">
            {[...Array(columns)].map((_, c) => (
              <Skeleton key={c} className={cn("h-3.5 flex-1", c === 0 && "flex-[1.6]")} />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (variant === "cards") {
    return (
      <div className={cn("grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4", className)} aria-busy="true">
        {[...Array(rows)].map((_, i) => (
          <Card key={i}>
            <CardContent className="p-5 flex items-center gap-3">
              <Skeleton className="w-10 h-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-2.5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (variant === "detail") {
    return (
      <div className={cn("space-y-4", className)} aria-busy="true">
        <div className="flex items-center gap-4">
          <Skeleton className="w-14 h-14 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
        <Card>
          <CardContent className="p-5 space-y-3">
            {[...Array(rows)].map((_, i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-2.5 w-24" />
                <Skeleton className="h-3.5 w-2/3" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  // list (default)
  return (
    <div className={cn("space-y-2.5", className)} aria-busy="true">
      {[...Array(rows)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-lg border border-border p-4">
          <Skeleton className="w-10 h-10 rounded-full flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-1/4" />
          </div>
          <Skeleton className="h-6 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
};
