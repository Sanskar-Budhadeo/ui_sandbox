import React from 'react';
import { cn } from '@/lib/utils';
import { 
  Syringe, 
  Sparkles, 
  Zap, 
  Scissors, 
  Heart,
  Calendar,
  Loader2
} from 'lucide-react';
import { AppointmentTemplate } from './hooks/useAppointmentTemplates';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface QuickBookTemplatesProps {
  templates: AppointmentTemplate[];
  loading: boolean;
  onSelectTemplate: (template: AppointmentTemplate) => void;
}

const ICON_MAP: Record<string, React.ElementType> = {
  syringe: Syringe,
  sparkles: Sparkles,
  zap: Zap,
  scissors: Scissors,
  heart: Heart,
  calendar: Calendar,
};

const COLOR_MAP: Record<string, string> = {
  blue: 'bg-blue-50 border-blue-200 hover:bg-blue-100 text-blue-700',
  purple: 'bg-purple-50 border-purple-200 hover:bg-purple-100 text-purple-700',
  green: 'bg-green-50 border-green-200 hover:bg-green-100 text-green-700',
  amber: 'bg-amber-50 border-amber-200 hover:bg-amber-100 text-amber-700',
  rose: 'bg-rose-50 border-rose-200 hover:bg-rose-100 text-rose-700',
  cyan: 'bg-cyan-50 border-cyan-200 hover:bg-cyan-100 text-cyan-700',
};

export const QuickBookTemplates: React.FC<QuickBookTemplatesProps> = ({
  templates,
  loading,
  onSelectTemplate,
}) => {
  if (loading) {
    return (
      <div className="px-4 py-2 border-b">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (templates.length === 0) {
    return null;
  }

  return (
    <div className="px-4 py-2 border-b">
      <TooltipProvider delayDuration={200}>
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          {templates.map((template) => {
            const IconComponent = ICON_MAP[template.icon] || Calendar;
            const colorClass = COLOR_MAP[template.color] || COLOR_MAP.blue;

            return (
              <Tooltip key={template.id}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onSelectTemplate(template)}
                    className={cn(
                      'flex items-center gap-1.5 px-3 py-1.5 rounded-full border shrink-0',
                      'text-xs font-medium whitespace-nowrap transition-all',
                      'hover:shadow-sm active:scale-[0.98]',
                      colorClass
                    )}
                  >
                    <IconComponent className="h-3 w-3" />
                    <span>{template.template_name}</span>
                    <span className="opacity-60">• {template.duration_minutes}m</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <div className="space-y-0.5">
                    <div className="font-medium">{template.template_name}</div>
                    {template.doctor && <div>Provider: {template.doctor.full_name}</div>}
                    {template.room && <div>Room: {template.room.resource_name}</div>}
                    <div>Duration: {template.duration_minutes} min</div>
                  </div>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>
    </div>
  );
};
