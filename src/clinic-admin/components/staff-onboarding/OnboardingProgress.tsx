import { cn } from '@/lib/utils';
import { UserPlus, MapPin, DollarSign, Calendar, Clock, CheckCircle, Stethoscope, Briefcase, Heart } from 'lucide-react';
import type { OnboardingStep } from './types';

const ICON_MAP: Record<string, any> = {
  UserPlus, MapPin, DollarSign, Calendar, Clock, CheckCircle, Stethoscope, Briefcase, Heart,
};

interface OnboardingProgressProps {
  steps: OnboardingStep[];
  currentStep: number;
  onStepClick: (step: number) => void;
}

export const OnboardingProgress = ({ steps, currentStep, onStepClick }: OnboardingProgressProps) => {
  return (
    <div className="flex items-center justify-between gap-1">
      {steps.map((step, idx) => {
        const Icon = ICON_MAP[step.icon] || CheckCircle;
        const isActive = step.id === currentStep;
        const isCompleted = step.id < currentStep;
        const isClickable = step.id < currentStep;

        return (
          <div key={step.id} className="flex items-center flex-1">
            <button
              onClick={() => isClickable && onStepClick(step.id)}
              disabled={!isClickable}
              className={cn(
                'flex items-center gap-2 px-3 py-2 rounded-lg transition-all w-full',
                isActive && 'bg-primary/10 border border-primary/30',
                isCompleted && 'bg-emerald-50 cursor-pointer hover:bg-emerald-100',
                !isActive && !isCompleted && 'opacity-50'
              )}
            >
              <div className={cn(
                'flex items-center justify-center w-8 h-8 rounded-full shrink-0',
                isActive && 'bg-primary text-primary-foreground',
                isCompleted && 'bg-emerald-500 text-white',
                !isActive && !isCompleted && 'bg-muted text-muted-foreground'
              )}>
                {isCompleted ? <CheckCircle className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </div>
              <div className="hidden lg:block text-left">
                <p className={cn('text-xs font-medium', isActive ? 'text-primary' : isCompleted ? 'text-emerald-700' : 'text-muted-foreground')}>
                  {step.title}
                </p>
                <p className="text-[10px] text-muted-foreground">{step.description}</p>
              </div>
            </button>
            {idx < steps.length - 1 && (
              <div className={cn('w-4 h-px mx-1 shrink-0', isCompleted ? 'bg-emerald-400' : 'bg-border')} />
            )}
          </div>
        );
      })}
    </div>
  );
};
