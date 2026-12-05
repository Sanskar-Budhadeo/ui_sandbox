
import React from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ProductCategory } from "@/components/reports/types";

// Update CategoryType to use ProductCategory type for consistency
export type CategoryType = ProductCategory;
interface CategoryCardProps extends React.HTMLAttributes<HTMLDivElement> {
  category: CategoryType;
  title: string;
  description?: string;
  icon?: LucideIcon | React.ReactNode;
  glassEffect?: boolean;
  gradient?: boolean;
  children?: React.ReactNode;
  hoverAnimation?: "scale" | "lift" | "glow" | "none";
}
export const CategoryCard = ({
  category,
  title,
  description,
  icon,
  glassEffect = false,
  gradient = false,
  hoverAnimation = "scale",
  className,
  children,
  ...props
}: CategoryCardProps) => {
  // Determine gradient background classes based on category
  const gradientClass = () => {
    switch (category) {
      case "medicine":
        return "bg-medicine-gradient";
      case "cosmetic":
        return "bg-cosmetic-gradient";
      case "skin":
        return "bg-skin-gradient";
      case "hair":
        return "bg-hair-gradient";
      default:
        return "bg-neutral-gradient";
    }
  };

  // Determine hover animation class
  const getHoverClass = () => {
    switch (hoverAnimation) {
      case "scale":
        return "hover:scale-105";
      case "lift":
        return "hover:-translate-y-2";
      case "glow":
        return "hover:shadow-glow";
      case "none":
      default:
        return "";
    }
  };

  // Determine classes based on category and options
  const cardClasses = cn(className, {
    // Apply glass effect if requested
    "bg-white/90 backdrop-blur-sm border-[0.5px] border-white/40": glassEffect,
    // Apply category-specific gradient if requested
    [gradientClass()]: gradient,
    // Otherwise apply light background with dark border
    [`bg-${category}-light border-${category}-dark/20`]: !gradient && !glassEffect
  }, `transition-all duration-300 overflow-hidden ${getHoverClass()}`);

  // Determine text color classes based on gradient
  const titleClass = gradient ? "text-white text-2xl font-bold" : "";
  const descriptionClass = gradient ? "text-white/90 text-base" : "";
  const contentClass = gradient ? "text-white" : "";
  
  return <Card className={cardClasses} {...props}>
      {(title || icon) && <CardHeader className="">
          {icon && <div className={`icon-container ${category}-icon mb-3 rounded-lg p-3 flex items-center justify-center ${gradient ? "bg-white/20" : ""}`}>
              {React.isValidElement(icon) ? icon : React.createElement(icon as LucideIcon, {
          className: cn("h-6 w-6", gradient ? "text-white" : "")
        })}
            </div>}
          {title && <CardTitle className={titleClass}>{title}</CardTitle>}
          {description && <CardDescription className={cn(descriptionClass, "line-clamp-2")}>
              {description}
            </CardDescription>}
        </CardHeader>}
      {children && <CardContent className={contentClass}>{children}</CardContent>}
    </Card>;
};

