
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium ring-offset-background transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:scale-[0.97]",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm hover:shadow-md",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90 shadow-sm hover:shadow-md",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground shadow-sm hover:shadow-md",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80 shadow-sm hover:shadow-md",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
        // Category-specific variants
        medicine: "bg-category-medicine text-white hover:bg-category-medicine/90 shadow-sm hover:shadow-md",
        cosmetic: "bg-category-cosmetic text-white hover:bg-category-cosmetic/90 shadow-sm hover:shadow-md",
        skin: "bg-category-skin text-white hover:bg-category-skin/90 shadow-sm hover:shadow-md",
        hair: "bg-category-hair text-white hover:bg-category-hair/90 shadow-sm hover:shadow-md",
        // Scoring variants
        excellent: "bg-scoring-excellent text-white hover:bg-scoring-excellent/90 shadow-sm hover:shadow-md",
        good: "bg-scoring-good text-white hover:bg-scoring-good/90 shadow-sm hover:shadow-md",
        average: "bg-scoring-average text-white hover:bg-scoring-average/90 shadow-sm hover:shadow-md",
        poor: "bg-scoring-poor text-white hover:bg-scoring-poor/90 shadow-sm hover:shadow-md",
        critical: "bg-scoring-critical text-white hover:bg-scoring-critical/90 shadow-sm hover:shadow-md"
      },
      size: {
        sm: "h-8 rounded-md px-3 text-xs",
        default: "h-10 px-4 py-2 text-sm",
        lg: "h-12 rounded-lg px-6 text-base",
        xl: "h-14 rounded-xl px-8 text-lg",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
        "icon-lg": "h-12 w-12"
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
