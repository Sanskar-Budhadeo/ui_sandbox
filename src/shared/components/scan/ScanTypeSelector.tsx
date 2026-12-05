import React from 'react';
import { Eye, Scissors, Stethoscope, ShieldAlert, Sparkles, ScanFace } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ScanType {
  id: string;
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
}

const allScanTypes: ScanType[] = [
  {
    id: 'facial',
    name: 'Facial',
    description: 'Face skin analysis',
    icon: Eye,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    id: 'hair',
    name: 'Hair',
    description: 'Scalp & hair analysis',
    icon: Scissors,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    id: 'skin',
    name: 'Targeted',
    description: 'Specific lesion',
    icon: Stethoscope,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    id: 'cancer',
    name: 'Skin Cancer',
    description: 'Lesion screening',
    icon: ShieldAlert,
    color: 'text-scoring-critical',
    bgColor: 'bg-scoring-critical/10',
  },
  {
    id: 'leprosy',
    name: 'Leprosy',
    description: "Hansen's patch screen",
    icon: ScanFace,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    id: 'prediction',
    name: 'Prediction',
    description: 'Procedure outcome preview',
    icon: Sparkles,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
];

interface ScanTypeSelectorProps {
  selectedType: string;
  onTypeSelect: (type: string) => void;
  disabled?: boolean;
  allowedTypes?: string[];
}

export const ScanTypeSelector: React.FC<ScanTypeSelectorProps> = ({
  selectedType,
  onTypeSelect,
  disabled = false,
  allowedTypes,
}) => {
  const scanTypes = allowedTypes
    ? allScanTypes.filter((t) => allowedTypes.includes(t.id))
    : allScanTypes;

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {scanTypes.map((type) => {
          const Icon = type.icon;
          const isSelected = selectedType === type.id;

          return (
            <button
              key={type.id}
              type="button"
              disabled={disabled}
              onClick={() => onTypeSelect(type.id)}
              className={cn(
                'flex flex-col items-center p-3 rounded-lg border text-center transition-all',
                'hover:border-primary/50 hover:bg-muted/50',
                'focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                isSelected
                  ? 'border-primary bg-primary/5 ring-1 ring-primary'
                  : 'border-border bg-card'
              )}
            >
              <div
                className={cn(
                  'w-10 h-10 rounded-full flex items-center justify-center mb-2',
                  type.bgColor
                )}
              >
                <Icon className={cn('w-5 h-5', type.color)} />
              </div>
              <span className="text-xs font-medium text-foreground">
                {type.name}
              </span>
              <span className="text-[10px] text-muted-foreground line-clamp-1">
                {type.description}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ScanTypeSelector;
