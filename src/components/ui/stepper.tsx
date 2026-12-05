import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Check } from "lucide-react";

interface Step {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface StepperProps {
  steps: Step[];
  currentStep: number;
  className?: string;
  onStepClick?: (step: number) => void;
}

export const Stepper = ({ steps, currentStep, className, onStepClick }: StepperProps) => {
  const progressPercent = ((currentStep - 1) / (steps.length - 1)) * 100;

  return (
    <div className={cn("relative", className)}>
      {/* Desktop stepper */}
      <div className="hidden sm:flex items-center justify-between relative">
        {/* Background track */}
        <div className="absolute top-5 left-[10%] right-[10%] h-0.5 bg-border/50 rounded-full" />
        {/* Animated progress fill */}
        <motion.div
          className="absolute top-5 left-[10%] h-0.5 bg-gradient-to-r from-primary via-primary to-primary/60 rounded-full origin-left"
          initial={false}
          animate={{ width: `${progressPercent * 0.8}%` }}
          transition={{ duration: 0.5, ease: "easeInOut" }}
        />

        {steps.map((step, index) => {
          const stepNumber = index + 1;
          const isActive = stepNumber === currentStep;
          const isCompleted = stepNumber < currentStep;
          const Icon = step.icon;

          return (
            <motion.button
              key={index}
              onClick={() => onStepClick?.(stepNumber)}
              className="flex flex-col items-center relative z-10 group"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.97 }}
            >
              <motion.div
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center border transition-all duration-300",
                  "backdrop-blur-md shadow-sm",
                  isActive && "bg-primary border-primary text-primary-foreground shadow-lg shadow-primary/20",
                  isCompleted && "bg-primary/90 border-primary/80 text-primary-foreground",
                  !isActive && !isCompleted && "bg-card/80 border-border/50 text-muted-foreground group-hover:border-primary/40 group-hover:text-foreground"
                )}
                animate={isActive ? { scale: [1, 1.08, 1] } : {}}
                transition={{ duration: 0.4 }}
              >
                {isCompleted ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Icon className="w-4 h-4" />
                )}
              </motion.div>
              <span
                className={cn(
                  "text-[11px] mt-1.5 font-medium transition-colors",
                  isActive && "text-primary",
                  isCompleted && "text-foreground",
                  !isActive && !isCompleted && "text-muted-foreground"
                )}
              >
                {step.title}
              </span>
            </motion.button>
          );
        })}
      </div>

      {/* Mobile compact stepper */}
      <div className="flex sm:hidden items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {(() => {
            const ActiveIcon = steps[currentStep - 1]?.icon;
            return ActiveIcon ? (
              <motion.div
                className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0"
                key={currentStep}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
              >
                <ActiveIcon className="w-4 h-4" />
              </motion.div>
            ) : null;
          })()}
          <div className="min-w-0">
            <motion.p
              className="text-sm font-semibold text-foreground truncate"
              key={`title-${currentStep}`}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
            >
              {steps[currentStep - 1]?.title}
            </motion.p>
            <p className="text-[10px] text-muted-foreground">
              Step {currentStep} of {steps.length}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => onStepClick?.(i + 1)}
              className={cn(
                "h-1.5 rounded-full transition-all duration-300",
                currentStep === i + 1
                  ? "w-4 bg-primary"
                  : i + 1 < currentStep
                    ? "w-1.5 bg-primary/50"
                    : "w-1.5 bg-border"
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
