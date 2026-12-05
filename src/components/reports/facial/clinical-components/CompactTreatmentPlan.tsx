import React from 'react';
import { Clock, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface TreatmentPriority {
  items: string[];
  cost_range?: string;
  timeline: string;
  rationale?: string;
}

interface CompactTreatmentPlanProps {
  highPriority?: TreatmentPriority;
  mediumPriority?: TreatmentPriority;
  lowPriority?: TreatmentPriority;
}

export const CompactTreatmentPlan: React.FC<CompactTreatmentPlanProps> = ({
  highPriority,
  mediumPriority,
  lowPriority
}) => {
  const getDefaultRationale = (phase: string) => {
    switch (phase) {
      case 'Immediate':
        return 'Critical interventions required now to address active concerns and prevent worsening. These treatments form the foundation of your care plan.';
      case 'Short-term':
        return 'Building on immediate care, these treatments target underlying issues and begin the healing process. Results typically visible within 2-8 weeks.';
      case 'Long-term':
        return 'Maintenance and enhancement phase focusing on sustained improvement, prevention, and optimization of skin health over months.';
      default:
        return '';
    }
  };

  const sections = [
    { 
      title: 'Immediate', 
      data: highPriority, 
      icon: AlertCircle, 
      color: 'red',
      rationale: highPriority?.rationale || getDefaultRationale('Immediate')
    },
    { 
      title: 'Short-term', 
      data: mediumPriority, 
      icon: Clock, 
      color: 'yellow',
      rationale: mediumPriority?.rationale || getDefaultRationale('Short-term')
    },
    { 
      title: 'Long-term', 
      data: lowPriority, 
      icon: CheckCircle, 
      color: 'green',
      rationale: lowPriority?.rationale || getDefaultRationale('Long-term')
    }
  ].filter(s => s.data);

  return (
    <TooltipProvider>
      <div className="grid md:grid-cols-3 gap-4">
        {sections.map(({ title, data, icon: Icon, color, rationale }) => (
          <div
            key={title}
            className={cn(
              'bg-white rounded-lg border-2 p-4 print:border-gray-300',
              color === 'red' && 'border-red-200',
              color === 'yellow' && 'border-yellow-200',
              color === 'green' && 'border-green-200'
            )}
          >
            <div className="flex items-center gap-2 mb-3">
              <Icon className={cn(
                'w-5 h-5',
                color === 'red' && 'text-red-600',
                color === 'yellow' && 'text-yellow-600',
                color === 'green' && 'text-green-600',
                'print:text-gray-700'
              )} />
              <h3 className="font-bold text-gray-900 text-sm flex-1">{title}</h3>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="print:hidden">
                    <Info className="w-4 h-4 text-muted-foreground hover:text-foreground transition-colors" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">{rationale}</p>
                </TooltipContent>
              </Tooltip>
            </div>

          <ul className="space-y-1.5 mb-3">
            {data?.items?.slice(0, 3).map((item, idx) => (
              <li key={idx} className="text-xs text-gray-700 flex items-start gap-1.5">
                <span className={cn(
                  'w-1 h-1 rounded-full mt-1.5 flex-shrink-0',
                  color === 'red' && 'bg-red-500',
                  color === 'yellow' && 'bg-yellow-500',
                  color === 'green' && 'bg-green-500',
                  'print:bg-gray-600'
                )} />
                {item}
              </li>
            ))}
          </ul>

          <div className={cn(
            'text-xs font-semibold px-2 py-1 rounded inline-block print:bg-gray-100 print:text-gray-700',
            color === 'red' && 'bg-red-50 text-red-700',
            color === 'yellow' && 'bg-yellow-50 text-yellow-700',
            color === 'green' && 'bg-green-50 text-green-700'
          )}>
            {data?.timeline}
          </div>
        </div>
      ))}
      </div>
    </TooltipProvider>
  );
};
