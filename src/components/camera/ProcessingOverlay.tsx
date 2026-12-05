import { motion, AnimatePresence } from "framer-motion";
import { Loader2, CheckCircle, AlertCircle, Sparkles } from "lucide-react";
import { ProductCategory } from "@/components/reports/types";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { CountdownTimer } from "./CountdownTimer";
import { Button } from "@/components/ui/button";

interface ProcessingOverlayProps {
  isVisible: boolean;
  category: ProductCategory;
  stage: "uploading" | "analyzing" | "complete" | "error";
  progress?: number;
  message?: string;
  showCountdown?: boolean;
  countdownSeconds?: number;
  onCountdownComplete?: () => void;
  onClose?: () => void;
}

const categoryTips = {
  medicine: [
    "Always check expiry dates before taking any medication",
    "Store medicines in a cool, dry place away from sunlight",
    "Never share prescription medications with others",
    "Keep a list of all medications you're currently taking",
    "Consult your doctor before mixing medications",
    "Read the label carefully for proper dosage instructions",
    "Report any unusual side effects to your healthcare provider",
    "Don't crush or break extended-release tablets",
    "Take antibiotics for the full prescribed duration",
    "Keep emergency contact numbers handy when starting new medications",
    "Use a pill organizer to avoid missing doses",
    "Don't stop medications abruptly without medical advice",
    "Store liquid medicines in the refrigerator if required",
    "Check for drug interactions with supplements and vitamins",
    "Keep medicines out of reach of children and pets",
    "Dispose of expired medications safely at pharmacies",
    "Take medications with food if stomach upset occurs",
    "Set reminders to take medications at consistent times",
    "Keep original packaging to track batch numbers",
    "Inform all healthcare providers about your current medications",
  ],
  cosmetic: [
    "Patch test new products on a small skin area first",
    "Check ingredients if you have sensitive skin",
    "Replace mascara every 3-6 months to avoid infections",
    "Clean makeup brushes regularly to prevent bacteria buildup",
    "Store products away from heat and direct sunlight",
    "Look for non-comedogenic labels if you have acne-prone skin",
    "Remove makeup before sleeping to prevent clogged pores",
    "Use sunscreen daily, even under makeup",
    "Don't share eye makeup to prevent infections",
    "Replace products if they change color, texture, or smell",
    "Use gentle, circular motions when applying skincare",
    "Wait between applying different skincare layers",
    "Check expiration dates on all beauty products",
    "Avoid touching your face with unwashed hands",
    "Use separate towels for face and body",
    "Start with small amounts when trying new products",
    "Keep makeup tools clean and sanitized",
    "Choose products suitable for your specific skin type",
    "Avoid overusing retinoids or acids initially",
    "Store opened products in cool, dry places",
  ],
  skin: [
    "Drink plenty of water to keep your skin hydrated",
    "Use sunscreen with at least SPF 30 daily",
    "Gentle cleansing is better than harsh scrubbing",
    "Moisturize while your skin is still damp for better absorption",
    "Don't pick at blemishes to avoid scarring",
    "Get 7-9 hours of sleep for healthy skin regeneration",
    "Eat antioxidant-rich foods for natural skin protection",
    "Change pillowcases regularly to reduce bacteria exposure",
    "Limit hot showers as they can strip natural oils",
    "Exercise regularly to improve blood circulation",
    "Manage stress levels as it affects skin health",
    "Protect your skin from harsh weather conditions",
    "Use a humidifier in dry environments",
    "Avoid touching your face throughout the day",
    "Include omega-3 fatty acids in your diet",
    "Exfoliate gently once or twice a week",
    "Wear protective clothing in strong sunlight",
    "Keep your phone screen clean to prevent breakouts",
    "Choose fragrance-free products for sensitive skin",
    "Consult a dermatologist for persistent skin issues",
  ],
  hair: [
    "Avoid excessive heat styling to prevent damage",
    "Use a wide-tooth comb on wet hair to reduce breakage",
    "Trim your hair regularly to prevent split ends",
    "Protect your hair from UV rays with leave-in treatments",
    "Don't wash your hair every day to maintain natural oils",
    "Use a silk pillowcase to reduce friction while sleeping",
    "Deep condition your hair weekly for extra moisture",
    "Avoid tight hairstyles that can cause hair loss",
    "Eat protein-rich foods to support hair growth",
    "Massage your scalp regularly to improve circulation",
    "Use cool water for the final rinse to add shine",
    "Avoid brushing wet hair when it's most fragile",
    "Apply heat protectant before using styling tools",
    "Choose sulfate-free shampoos for gentler cleansing",
    "Sleep with loose braids to prevent tangles",
    "Stay hydrated as it affects hair health",
    "Avoid chemical treatments too frequently",
    "Use natural oils like argan or coconut for nourishment",
    "Protect hair from chlorine when swimming",
    "Be gentle when towel-drying to avoid breakage",
  ],
  neutral: [
    "Regular health check-ups help catch issues early",
    "Read product labels carefully before use",
    "Store products according to manufacturer instructions",
    "Consult professionals for personalized advice",
    "Keep track of your health and beauty routine",
    "Stay informed about product recalls and safety alerts",
    "Maintain good hygiene practices daily",
    "Listen to your body and watch for any changes",
  ],
} as const;

type CategoryTheme = {
  textClass: string;       // text-category-skin
  ringClass: string;       // border-category-skin
  glowVar: string;         // CSS var for radial glow
  softBgClass: string;     // bg-category-skin/15 etc (used for chip bg)
  iconBgClass: string;     // chip background for the tip icon
};

const getCategoryTheme = (category: ProductCategory): CategoryTheme => {
  switch (category) {
    case "medicine":
      return {
        textClass: "text-category-medicine",
        ringClass: "border-category-medicine",
        glowVar: "hsl(var(--category-medicine) / 0.22)",
        softBgClass: "bg-category-medicine/15",
        iconBgClass: "bg-category-medicine-light",
      };
    case "cosmetic":
      return {
        textClass: "text-category-cosmetic",
        ringClass: "border-category-cosmetic",
        glowVar: "hsl(var(--category-cosmetic) / 0.22)",
        softBgClass: "bg-category-cosmetic/15",
        iconBgClass: "bg-category-cosmetic-light",
      };
    case "skin":
      return {
        textClass: "text-category-skin",
        ringClass: "border-category-skin",
        glowVar: "hsl(var(--category-skin) / 0.22)",
        softBgClass: "bg-category-skin/15",
        iconBgClass: "bg-category-skin-light",
      };
    case "hair":
      return {
        textClass: "text-category-hair",
        ringClass: "border-category-hair",
        glowVar: "hsl(var(--category-hair) / 0.22)",
        softBgClass: "bg-category-hair/15",
        iconBgClass: "bg-category-hair-light",
      };
    default:
      return {
        textClass: "text-foreground",
        ringClass: "border-foreground",
        glowVar: "hsl(var(--foreground) / 0.12)",
        softBgClass: "bg-muted",
        iconBgClass: "bg-muted",
      };
  }
};

const usePrefersReducedMotion = () => {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return reduced;
};

const STAGE_INDEX: Record<ProcessingOverlayProps["stage"], number> = {
  uploading: 0,
  analyzing: 1,
  complete: 2,
  error: 1, // sit on the analyzing bead but tint it as error
};

const STAGE_CHIP_LABEL: Record<ProcessingOverlayProps["stage"], string> = {
  uploading: "Step 1 · Uploading",
  analyzing: "Step 2 · Analyzing",
  complete: "Done",
  error: "Error",
};

export const ProcessingOverlay = ({
  isVisible,
  category,
  stage,
  progress = 0,
  message,
  showCountdown = false,
  countdownSeconds = 120,
  onCountdownComplete,
  onClose,
}: ProcessingOverlayProps) => {
  const reduced = usePrefersReducedMotion();
  const theme = getCategoryTheme(category);
  const [currentTip, setCurrentTip] = useState("");

  useEffect(() => {
    if (isVisible && (stage === "uploading" || stage === "analyzing")) {
      const tips = categoryTips[category] || categoryTips.neutral;
      setCurrentTip(tips[Math.floor(Math.random() * tips.length)]);
      const interval = setInterval(() => {
        setCurrentTip(tips[Math.floor(Math.random() * tips.length)]);
      }, 4500);
      return () => clearInterval(interval);
    }
  }, [isVisible, stage, category]);

  const stageInfo = useMemo(() => {
    switch (stage) {
      case "uploading":
        return {
          title: "Uploading image",
          description: "Preparing your image for analysis…",
          Icon: Loader2,
          iconAnimate: !reduced,
        };
      case "analyzing":
        return {
          title: "Analyzing…",
          description: message || `AI is analyzing your ${category}`,
          Icon: Loader2,
          iconAnimate: !reduced,
        };
      case "complete":
        return {
          title: "Analysis complete",
          description: "Preparing your detailed report",
          Icon: CheckCircle,
          iconAnimate: false,
        };
      case "error":
        return {
          title: "Analysis failed",
          description: message || "Please try again",
          Icon: AlertCircle,
          iconAnimate: false,
        };
    }
  }, [stage, message, category, reduced]);

  if (!isVisible) return null;

  const isError = stage === "error";
  const isComplete = stage === "complete";
  const isWorking = stage === "uploading" || stage === "analyzing";

  // Ring color: success on complete, destructive on error, category accent otherwise
  const ringTextClass = isComplete
    ? "text-scoring-excellent"
    : isError
    ? "text-destructive"
    : theme.textClass;

  // Indeterminate when no real progress is supplied during analyze
  const indeterminate = isWorking && (!progress || progress <= 0);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-modal flex items-center justify-center bg-background/70 backdrop-blur-md"
      aria-modal="true"
      role="dialog"
      aria-label={stageInfo.title}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 8 }}
        animate={
          reduced
            ? { scale: 1, opacity: 1, y: 0 }
            : { scale: 1, opacity: 1, y: [0, -2, 0] }
        }
        transition={
          reduced
            ? { duration: 0.2 }
            : { y: { duration: 4, repeat: Infinity, ease: "easeInOut" }, scale: { duration: 0.25 }, opacity: { duration: 0.25 } }
        }
        tabIndex={-1}
        role="status"
        aria-live="polite"
        className={cn(
          "relative mx-4 w-full max-w-sm overflow-hidden rounded-3xl border border-border/60 bg-card/95 p-7 text-center shadow-2xl backdrop-blur-xl"
        )}
      >
        {/* Ambient gradient flourish behind everything */}
        {!reduced && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              background: `radial-gradient(120% 80% at 50% 0%, ${theme.glowVar}, transparent 60%)`,
            }}
          />
        )}

        {/* Stage chip */}
        <div className="relative mb-5 flex justify-center">
          <span
            className={cn(
              "inline-flex h-6 items-center rounded-full border border-border/60 bg-background/70 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em]",
              isError
                ? "text-destructive"
                : isComplete
                ? "text-scoring-excellent"
                : "text-muted-foreground",
            )}
          >
            {STAGE_CHIP_LABEL[stage]}
          </span>
        </div>

        {/* Animated icon ring */}
        <div className="relative mx-auto mb-6 flex h-24 w-24 items-center justify-center">
          {/* Soft radial glow */}
          <div
            aria-hidden
            className="absolute inset-0 rounded-full"
            style={{
              background: `radial-gradient(circle, ${theme.glowVar}, transparent 70%)`,
              filter: "blur(6px)",
            }}
          />

          {/* Outer rotating ring */}
          <motion.div
            aria-hidden
            className={cn(
              "absolute inset-0 rounded-full border-2 border-transparent",
              ringTextClass,
            )}
            style={{
              borderTopColor: "currentColor",
              borderRightColor: "currentColor",
              opacity: 0.9,
            }}
            animate={isWorking && !reduced ? { rotate: 360 } : { rotate: 0 }}
            transition={
              isWorking && !reduced
                ? { repeat: Infinity, duration: 1.6, ease: "linear" }
                : { duration: 0.3 }
            }
          />

          {/* Inner counter-rotating ring (softer) */}
          <motion.div
            aria-hidden
            className={cn(
              "absolute inset-2 rounded-full border-2 border-transparent",
              ringTextClass,
            )}
            style={{
              borderBottomColor: "currentColor",
              opacity: 0.4,
            }}
            animate={isWorking && !reduced ? { rotate: -360 } : { rotate: 0 }}
            transition={
              isWorking && !reduced
                ? { repeat: Infinity, duration: 2.4, ease: "linear" }
                : { duration: 0.3 }
            }
          />

          {/* Center icon */}
          <motion.div
            className={cn("relative z-10", ringTextClass)}
            animate={
              isComplete
                ? { scale: [1, 1.18, 1] }
                : isError
                ? { x: [0, -4, 4, -3, 3, 0] }
                : { scale: 1 }
            }
            transition={
              isComplete
                ? { duration: 0.55, ease: "easeOut" }
                : isError
                ? { duration: 0.45 }
                : { duration: 0.3 }
            }
          >
            <stageInfo.Icon
              className={cn(
                "h-9 w-9",
                stageInfo.iconAnimate && stage !== "complete" && stage !== "error" && "animate-spin",
              )}
              strokeWidth={2.2}
            />
          </motion.div>
        </div>

        {/* Title + description */}
        <h3 className="relative text-heading-md font-bold text-foreground">
          {stageInfo.title}
        </h3>
        <p className="relative mt-1 text-body-sm text-muted-foreground">
          {stageInfo.description}
        </p>

        {isError && onClose && (
          <div className="relative mt-5">
            <Button type="button" variant="outline" className="w-full" onClick={onClose}>
              Try again
            </Button>
          </div>
        )}

        {/* Countdown for analysis */}
        {showCountdown && stage === "analyzing" && (
          <div className="relative mt-6">
            <CountdownTimer
              totalSeconds={countdownSeconds}
              isActive={stage === "analyzing"}
              stage="analyzing"
              onComplete={onCountdownComplete}
            />
          </div>
        )}

        {/* Progress bar — determinate or indeterminate shimmer */}
        {!showCountdown && isWorking && (
          <div className="relative mt-6">
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-muted">
              {indeterminate ? (
                <motion.div
                  aria-hidden
                  className={cn("absolute inset-y-0 w-1/3 rounded-full", theme.softBgClass)}
                  style={{
                    background: `linear-gradient(90deg, transparent, hsl(var(--${
                      category === "medicine"
                        ? "category-medicine"
                        : category === "cosmetic"
                        ? "category-cosmetic"
                        : category === "skin"
                        ? "category-skin"
                        : category === "hair"
                        ? "category-hair"
                        : "foreground"
                    })) 50%, transparent)`,
                  }}
                  animate={reduced ? { x: 0 } : { x: ["-50%", "200%"] }}
                  transition={
                    reduced
                      ? { duration: 0.3 }
                      : { repeat: Infinity, duration: 1.4, ease: "easeInOut" }
                  }
                />
              ) : (
                <motion.div
                  className={cn("h-full rounded-full", theme.softBgClass)}
                  style={{
                    background: `linear-gradient(90deg, hsl(var(--${
                      category === "medicine"
                        ? "category-medicine"
                        : category === "cosmetic"
                        ? "category-cosmetic"
                        : category === "skin"
                        ? "category-skin"
                        : category === "hair"
                        ? "category-hair"
                        : "foreground"
                    })) 0%, hsl(var(--${
                      category === "medicine"
                        ? "category-medicine"
                        : category === "cosmetic"
                        ? "category-cosmetic"
                        : category === "skin"
                        ? "category-skin"
                        : category === "hair"
                        ? "category-hair"
                        : "foreground"
                    }) / 0.6) 100%)`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                />
              )}
            </div>
            {!indeterminate && stage === "uploading" && (
              <div className="mt-1.5 flex justify-end">
                <span className="text-label-sm tabular-nums text-muted-foreground">
                  {Math.round(progress)}%
                </span>
              </div>
            )}
          </div>
        )}

        {/* Tip card */}
        <AnimatePresence mode="wait">
          {isWorking && currentTip && (
            <motion.div
              key={currentTip}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.4 }}
              className="relative mt-6 rounded-2xl border border-border/60 bg-muted/60 p-3.5 text-left"
            >
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                    theme.iconBgClass,
                  )}
                >
                  <Sparkles className={cn("h-4 w-4", theme.textClass)} strokeWidth={2.2} />
                </div>
                <div className="min-w-0">
                  <p className="text-label-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    Quick tip
                  </p>
                  <p className="mt-0.5 text-body-sm leading-relaxed text-foreground">
                    {currentTip}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Step beads — uploading → analyzing → complete */}
        <div className="relative mt-6 flex items-center justify-center gap-2">
          {[0, 1, 2].map((i) => {
            const activeIdx = STAGE_INDEX[stage];
            const isCompleted = isComplete || i < activeIdx;
            const isActive = !isComplete && i === activeIdx && !isError;
            const isErrorBead = isError && i === activeIdx;

            return (
              <motion.span
                key={i}
                aria-hidden
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-500",
                  isCompleted
                    ? "w-6 bg-scoring-excellent"
                    : isErrorBead
                    ? "w-6 bg-destructive"
                    : isActive
                    ? cn("w-6", theme.softBgClass.replace("/15", ""))
                    : "w-2.5 bg-muted",
                )}
                animate={
                  isActive && !reduced
                    ? { opacity: [0.6, 1, 0.6] }
                    : { opacity: 1 }
                }
                transition={
                  isActive && !reduced
                    ? { repeat: Infinity, duration: 1.4, ease: "easeInOut" }
                    : { duration: 0.3 }
                }
                style={
                  isActive
                    ? {
                        backgroundColor: `hsl(var(--${
                          category === "medicine"
                            ? "category-medicine"
                            : category === "cosmetic"
                            ? "category-cosmetic"
                            : category === "skin"
                            ? "category-skin"
                            : category === "hair"
                            ? "category-hair"
                            : "foreground"
                        }))`,
                      }
                    : undefined
                }
              />
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};
