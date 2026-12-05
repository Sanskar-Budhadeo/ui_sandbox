import * as React from "react"
import * as ProgressPrimitive from "@radix-ui/react-progress"

import { cn } from "@/lib/utils"

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & {
    indicatorClassName?: string;
    showRangeMarkers?: boolean;
  }
>(({ className, value, indicatorClassName, showRangeMarkers = false, ...props }, ref) => (
  <div className="relative">
    <ProgressPrimitive.Root
      ref={ref}
      className={cn(
        "relative h-4 w-full overflow-hidden rounded-full bg-secondary",
        className
      )}
      {...props}
    >
      <ProgressPrimitive.Indicator
        className={cn(
          "h-full w-full flex-1 bg-primary transition-all",
          indicatorClassName
        )}
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
    
    {/* Range Markers */}
    {showRangeMarkers && (
      <div className="absolute -top-1 left-0 right-0 flex justify-between text-xs pointer-events-none">
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-6 bg-red-400"></div>
          <span className="text-red-600 mt-1">0</span>
        </div>
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-6 bg-amber-400"></div>
          <span className="text-amber-600 mt-1">50</span>
        </div>
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-6 bg-green-400"></div>
          <span className="text-green-600 mt-1">85</span>
        </div>
        <div className="flex flex-col items-center">
          <div className="w-0.5 h-6 bg-green-600"></div>
          <span className="text-green-700 mt-1">100</span>
        </div>
      </div>
    )}
  </div>
))
Progress.displayName = ProgressPrimitive.Root.displayName

export { Progress }