
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const enhancedButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        // Primary CTA - highest priority actions
        primary: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm hover:shadow-md active:scale-95",
        
        // Secondary CTA - important but not primary
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-sm hover:shadow-md active:scale-95",
        
        // Watch Demo - special outline variant
        demo: "border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-primary-foreground shadow-sm hover:shadow-md active:scale-95 font-semibold",
        
        // Outline - general purpose outline
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground shadow-sm hover:shadow-md active:scale-95",
        
        // Ghost - minimal emphasis
        ghost: "hover:bg-accent hover:text-accent-foreground active:scale-95",
        
        // Link - text-based actions
        link: "text-primary underline-offset-4 hover:underline",
        
        // Destructive - dangerous actions
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm hover:shadow-md active:scale-95",
        
        // Category-specific variants with improved contrast
        medicine: "bg-category-medicine text-white hover:bg-category-medicine/90 shadow-sm hover:shadow-md active:scale-95",
        cosmetic: "bg-category-cosmetic text-white hover:bg-category-cosmetic/90 shadow-sm hover:shadow-md active:scale-95",
        skin: "bg-category-skin text-white hover:bg-category-skin/90 shadow-sm hover:shadow-md active:scale-95",
        hair: "bg-category-hair text-white hover:bg-category-hair/90 shadow-sm hover:shadow-md active:scale-95",
        
        // Scoring variants for results
        excellent: "bg-scoring-excellent text-white hover:bg-scoring-excellent/90 shadow-sm hover:shadow-md active:scale-95",
        good: "bg-scoring-good text-white hover:bg-scoring-good/90 shadow-sm hover:shadow-md active:scale-95",
        average: "bg-scoring-average text-white hover:bg-scoring-average/90 shadow-sm hover:shadow-md active:scale-95",
        poor: "bg-scoring-poor text-white hover:bg-scoring-poor/90 shadow-sm hover:shadow-md active:scale-95",
        critical: "bg-scoring-critical text-white hover:bg-scoring-critical/90 shadow-sm hover:shadow-md active:scale-95"
      },
      size: {
        sm: "h-8 rounded-md px-3 text-xs",
        default: "h-10 px-4 py-2 text-sm",
        lg: "h-12 rounded-lg px-6 text-base font-semibold",
        xl: "h-14 rounded-xl px-8 text-lg font-semibold",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
        "icon-lg": "h-12 w-12"
      },
      emphasis: {
        low: "font-normal",
        medium: "font-medium", 
        high: "font-semibold",
        maximum: "font-bold"
      }
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
      emphasis: "medium"
    },
  }
)

export interface EnhancedButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof enhancedButtonVariants> {
  asChild?: boolean
}

const EnhancedButton = React.forwardRef<HTMLButtonElement, EnhancedButtonProps>(
  ({ className, variant, size, emphasis, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(enhancedButtonVariants({ variant, size, emphasis, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
EnhancedButton.displayName = "EnhancedButton"

export { EnhancedButton, enhancedButtonVariants }
