import {
  Home,
  MapPin,
  Monitor,
  Users,
  Stethoscope,
  Calendar,
  CheckCircle,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { SetupWizardStep } from './types';

const STEP_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  MapPin,
  Monitor,
  Users,
  Stethoscope,
  Calendar,
  CheckCircle,
  Settings,
  ShieldCheck,
};

interface WizardStepIndicatorProps {
  steps: SetupWizardStep[];
  currentStep: number;
  onGoToStep: (step: number) => void;
}

export function WizardStepIndicator({ steps, currentStep, onGoToStep }: WizardStepIndicatorProps) {
  return (
    <div className="flex items-center justify-between mt-4 overflow-x-auto pb-2">
      {steps.map((step) => {
        const Icon = STEP_ICONS[step.icon];
        const isActive = step.id === currentStep;
        const isCompleted = step.id < currentStep;

        return (
          <button
            key={step.id}
            onClick={() => onGoToStep(step.id)}
            className={`flex flex-col items-center gap-1 min-w-[64px] transition-colors ${
              isActive
                ? 'text-primary'
                : isCompleted
                ? 'text-green-600'
                : 'text-muted-foreground'
            }`}
          >
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                isActive
                  ? 'border-primary bg-primary/10'
                  : isCompleted
                  ? 'border-green-600 bg-green-100'
                  : 'border-muted-foreground/30 bg-muted'
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
            </div>
            <span className="text-[10px] font-medium hidden sm:block leading-tight text-center">
              {step.title}
            </span>
          </button>
        );
      })}
    </div>
  );
}
