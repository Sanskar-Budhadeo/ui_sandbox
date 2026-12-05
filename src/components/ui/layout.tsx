
import React from 'react';
import { cn } from '@/lib/utils';
import { cva, type VariantProps } from 'class-variance-authority';

const containerVariants = cva(
  "w-full mx-auto px-4 sm:px-6 lg:px-8",
  {
    variants: {
      size: {
        sm: "max-w-2xl",
        md: "max-w-4xl", 
        lg: "max-w-6xl",
        xl: "max-w-7xl",
        full: "max-w-none"
      },
      spacing: {
        none: "px-0",
        xs: "px-1 sm:px-2",
        sm: "px-2 sm:px-4",
        md: "px-4 sm:px-6 lg:px-8",
        lg: "px-6 sm:px-8 lg:px-12"
      }
    },
    defaultVariants: {
      size: "lg",
      spacing: "sm"
    }
  }
);

const gridVariants = cva(
  "grid",
  {
    variants: {
      cols: {
        1: "grid-cols-1",
        2: "grid-cols-1 md:grid-cols-2",
        3: "grid-cols-1 md:grid-cols-2 lg:grid-cols-3",
        4: "grid-cols-1 md:grid-cols-2 lg:grid-cols-4",
        auto: "grid-cols-[repeat(auto-fit,minmax(280px,1fr))]"
      },
      gap: {
        none: "gap-0",
        xs: "gap-1",
        sm: "gap-2",
        md: "gap-3",
        lg: "gap-4",
        xl: "gap-6"
      }
    },
    defaultVariants: {
      cols: 2,
      gap: "sm"
    }
  }
);

const sectionVariants = cva(
  "",
  {
    variants: {
      spacing: {
        none: "space-y-0",
        xs: "space-y-1",
        sm: "space-y-2", 
        md: "space-y-3",
        lg: "space-y-4",
        xl: "space-y-6"
      },
      padding: {
        none: "p-0",
        xs: "p-2",
        sm: "p-3",
        md: "p-4",
        lg: "p-6"
      }
    },
    defaultVariants: {
      spacing: "sm",
      padding: "none"
    }
  }
);

export interface ContainerProps 
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof containerVariants> {}

export interface GridProps 
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof gridVariants> {}

export interface SectionProps 
  extends React.HTMLAttributes<HTMLElement>,
    VariantProps<typeof sectionVariants> {}

export const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, size, spacing, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(containerVariants({ size, spacing }), className)}
      {...props}
    />
  )
);
Container.displayName = "Container";

export const Grid = React.forwardRef<HTMLDivElement, GridProps>(
  ({ className, cols, gap, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(gridVariants({ cols, gap }), className)}
      {...props}
    />
  )
);
Grid.displayName = "Grid";

export const Section = React.forwardRef<HTMLElement, SectionProps>(
  ({ className, spacing, padding, ...props }, ref) => (
    <section
      ref={ref}
      className={cn(sectionVariants({ spacing, padding }), className)}
      {...props}
    />
  )
);
Section.displayName = "Section";
