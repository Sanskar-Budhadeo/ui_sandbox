import React from 'react';
import { Info, HelpCircle } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface SectionInfoTooltipProps {
  title?: string;
  description: string;
  guidelines?: string[];
  example?: string;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
  iconClassName?: string;
  variant?: 'info' | 'help';
}

export function SectionInfoTooltip({
  title,
  description,
  guidelines,
  example,
  side = 'top',
  align = 'center',
  className,
  iconClassName,
  variant = 'info',
}: SectionInfoTooltipProps) {
  const IconComponent = variant === 'help' ? HelpCircle : Info;

  return (
    <TooltipProvider delayDuration={150}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className={cn(
              'inline-flex items-center justify-center p-0.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors focus:outline-none focus:ring-1 focus:ring-primary/40',
              className
            )}
            aria-label={title || 'Section guidance'}
          >
            <IconComponent className={cn('h-3.5 w-3.5', iconClassName)} />
          </button>
        </TooltipTrigger>
        <TooltipContent
          side={side}
          align={align}
          className="max-w-xs sm:max-w-sm p-3 text-left space-y-1.5 shadow-lg border border-border/80 bg-popover text-popover-foreground rounded-lg"
        >
          {title && (
            <div className="font-semibold text-xs tracking-tight text-foreground flex items-center gap-1.5">
              <IconComponent className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>{title}</span>
            </div>
          )}
          <p className="text-xs text-muted-foreground leading-relaxed">
            {description}
          </p>
          {guidelines && guidelines.length > 0 && (
            <ul className="text-[11px] text-muted-foreground list-disc pl-4 space-y-0.5 pt-1">
              {guidelines.map((g, idx) => (
                <li key={idx}>{g}</li>
              ))}
            </ul>
          )}
          {example && (
            <div className="text-[11px] pt-1 border-t border-border/40 text-primary/90 font-mono">
              <span className="font-sans font-medium text-foreground">Example: </span>
              {example}
            </div>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
