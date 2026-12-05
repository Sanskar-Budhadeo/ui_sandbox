import { cn } from "@/lib/utils";
import { motion, type HTMLMotionProps } from "framer-motion";
import { forwardRef } from "react";

type Tone =
  | "white"
  | "dark"
  | "skin"
  | "hair"
  | "medicine"
  | "cosmetic"
  | "streak"
  | "hero";

const toneClasses: Record<Tone, string> = {
  white: "bg-card text-card-foreground border border-border",
  dark: "bg-neutral-900 text-white border border-neutral-800",
  skin: "bg-category-skin-light text-foreground border border-category-skin/15",
  hair: "bg-category-hair-light text-foreground border border-category-hair/20",
  medicine:
    "bg-category-medicine-light text-foreground border border-category-medicine/15",
  cosmetic:
    "bg-category-cosmetic-light text-foreground border border-category-cosmetic/15",
  streak: "bg-wellness-streak text-wellness-streak-fg border border-wellness-streak/40",
  hero:
    "text-white border border-white/10 bg-[linear-gradient(135deg,hsl(var(--wellness-hero-from)),hsl(var(--wellness-hero-via))_55%,hsl(var(--wellness-hero-to)))]",
};

interface BentoTileProps extends HTMLMotionProps<"div"> {
  tone?: Tone;
  interactive?: boolean;
  padded?: boolean;
}

export const BentoTile = forwardRef<HTMLDivElement, BentoTileProps>(
  ({ tone = "white", interactive = false, padded = true, className, children, ...rest }, ref) => {
    return (
      <motion.div
        ref={ref}
        whileHover={interactive ? { y: -3 } : undefined}
        transition={{ type: "spring", stiffness: 320, damping: 24 }}
        className={cn(
          "relative overflow-hidden rounded-3xl shadow-sm",
          padded && "p-6",
          interactive && "cursor-pointer hover:shadow-lg transition-shadow",
          toneClasses[tone],
          className,
        )}
        {...rest}
      >
        {children}
      </motion.div>
    );
  },
);
BentoTile.displayName = "BentoTile";
