
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const enhancedCardVariants = cva(
  "rounded-lg border bg-card text-card-foreground transition-all duration-200",
  {
    variants: {
      variant: {
        // Clean, minimal card designs without gradients
        default: "shadow-sm hover:shadow-md border-border",
        elevated: "shadow-md hover:shadow-lg border-border",
        minimal: "border-border/50 shadow-none hover:shadow-sm",
        
        // Glass effect for overlays
        glass: "bg-card/95 backdrop-blur-sm border-border/30 shadow-sm",
        
        // Interactive cards
        interactive: "shadow-sm hover:shadow-md hover:-translate-y-1 cursor-pointer border-border",
        
        // Category-themed cards with subtle accents
        medicine: "border-l-4 border-l-category-medicine bg-category-medicine-light/20 shadow-sm hover:shadow-md",
        cosmetic: "border-l-4 border-l-category-cosmetic bg-category-cosmetic-light/20 shadow-sm hover:shadow-md", 
        skin: "border-l-4 border-l-category-skin bg-category-skin-light/20 shadow-sm hover:shadow-md",
        hair: "border-l-4 border-l-category-hair bg-category-hair-light/20 shadow-sm hover:shadow-md",
        
        // Scoring-based cards
        excellent: "border-l-4 border-l-scoring-excellent bg-scoring-excellent/5 shadow-sm",
        good: "border-l-4 border-l-scoring-good bg-scoring-good/5 shadow-sm",
        average: "border-l-4 border-l-scoring-average bg-scoring-average/5 shadow-sm",
        poor: "border-l-4 border-l-scoring-poor bg-scoring-poor/5 shadow-sm",
        critical: "border-l-4 border-l-scoring-critical bg-scoring-critical/5 shadow-sm"
      },
      padding: {
        none: "p-0",
        sm: "p-3",
        default: "p-4", 
        lg: "p-6",
        xl: "p-8"
      },
      spacing: {
        tight: "space-y-2",
        default: "space-y-4",
        relaxed: "space-y-6"
      }
    },
    defaultVariants: {
      variant: "default",
      padding: "default",
      spacing: "default"
    }
  }
)

export interface EnhancedCardProps 
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof enhancedCardVariants> {}

const EnhancedCard = React.forwardRef<HTMLDivElement, EnhancedCardProps>(
  ({ className, variant, padding, spacing, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(enhancedCardVariants({ variant, padding, spacing }), className)}
      {...props}
    />
  )
)
EnhancedCard.displayName = "EnhancedCard"

const EnhancedCardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5", className)}
    {...props}
  />
))
EnhancedCardHeader.displayName = "EnhancedCardHeader"

const EnhancedCardTitle = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      "font-semibold leading-none tracking-tight text-heading-lg text-foreground",
      className
    )}
    {...props}
  />
))
EnhancedCardTitle.displayName = "EnhancedCardTitle"

const EnhancedCardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-body-sm text-muted-foreground leading-relaxed", className)}
    {...props}
  />
))
EnhancedCardDescription.displayName = "EnhancedCardDescription"

const EnhancedCardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("", className)} {...props} />
))
EnhancedCardContent.displayName = "EnhancedCardContent"

const EnhancedCardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center pt-4", className)}
    {...props}
  />
))
EnhancedCardFooter.displayName = "EnhancedCardFooter"

export { 
  EnhancedCard, 
  EnhancedCardHeader, 
  EnhancedCardFooter, 
  EnhancedCardTitle, 
  EnhancedCardDescription, 
  EnhancedCardContent,
  enhancedCardVariants 
}
