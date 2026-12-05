
import React from 'react';
import { LucideIcon } from 'lucide-react';

interface MechanismStepProps {
  step: string;
  index: number;
  Icon?: LucideIcon;
  title?: string;
  isLast?: boolean;
}

export const MechanismStep: React.FC<MechanismStepProps> = ({ 
  step, 
  index, 
  Icon, 
  title,
  isLast = false 
}) => {
  return (
    <div className="flex items-start">
      <div className="bg-medicine-primary text-white rounded-full h-5 w-5 flex items-center justify-center text-xs font-medium mr-2 mt-0.5 flex-shrink-0">
        {index + 1}
      </div>
      <div>
        {title && <h4 className="text-sm font-medium mb-1">{title}</h4>}
        <p className="text-sm">{step}</p>
        {Icon && (
          <div className="mt-1">
            <Icon className="h-4 w-4 text-medicine-primary inline mr-1" />
          </div>
        )}
      </div>
    </div>
  );
};
