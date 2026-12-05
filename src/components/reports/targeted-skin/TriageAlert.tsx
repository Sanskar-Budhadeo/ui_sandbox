import React from 'react';
import { AlertTriangle, Clock, Calendar, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';

interface TriageAlertProps {
  urgencyLevel: 'immediate' | 'urgent' | 'routine' | 'monitor';
  className?: string;
}

const triageConfig = {
  immediate: {
    icon: AlertTriangle,
    label: 'IMMEDIATE EVALUATION REQUIRED',
    description: 'Patient requires immediate medical attention',
    bgColor: 'bg-scoring-critical',
    textColor: 'text-white',
    borderColor: 'border-scoring-critical',
  },
  urgent: {
    icon: AlertTriangle,
    label: 'URGENT EVALUATION NEEDED',
    description: 'Schedule appointment within 24-48 hours',
    bgColor: 'bg-scoring-poor',
    textColor: 'text-white',
    borderColor: 'border-scoring-poor',
  },
  routine: {
    icon: Calendar,
    label: 'ROUTINE FOLLOW-UP',
    description: 'Schedule standard follow-up appointment',
    bgColor: 'bg-scoring-average',
    textColor: 'text-white',
    borderColor: 'border-scoring-average',
  },
  monitor: {
    icon: CheckCircle,
    label: 'CONTINUE MONITORING',
    description: 'No immediate action required, routine monitoring recommended',
    bgColor: 'bg-scoring-good',
    textColor: 'text-white',
    borderColor: 'border-scoring-good',
  },
};

export const TriageAlert: React.FC<TriageAlertProps> = ({ urgencyLevel, className }) => {
  const config = triageConfig[urgencyLevel];
  const Icon = config.icon;

  return (
    <Card className={cn(
      'border-2 p-4 shadow-lg',
      config.bgColor,
      config.borderColor,
      className
    )}>
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          <Icon className={cn('h-8 w-8', config.textColor)} />
        </div>
        <div className="flex-1">
          <h3 className={cn('text-lg font-bold mb-1', config.textColor)}>
            {config.label}
          </h3>
          <p className={cn('text-sm', config.textColor, 'opacity-90')}>
            {config.description}
          </p>
        </div>
      </div>
    </Card>
  );
};
