import React from 'react';
import { Monitor, Smartphone, MonitorSmartphone } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { cn } from '@/lib/utils';

type LayoutMode = 'auto' | 'desktop' | 'mobile';

const modes: { value: LayoutMode; icon: typeof Monitor; label: string }[] = [
  { value: 'auto', icon: MonitorSmartphone, label: 'Auto' },
  { value: 'desktop', icon: Monitor, label: 'Desktop' },
  { value: 'mobile', icon: Smartphone, label: 'Mobile' },
];

export const LayoutModeToggle: React.FC<{ compact?: boolean }> = ({ compact }) => {
  const { layoutMode, setLayoutMode } = useMobileDetection();

  return (
    <div className="flex items-center bg-muted/50 rounded-full p-0.5 gap-0.5">
      {modes.map(({ value, icon: Icon, label }) => (
        <Tooltip key={value}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                'h-7 w-7 rounded-full transition-all',
                layoutMode === value
                  ? 'bg-background shadow-sm text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setLayoutMode(value)}
            >
              <Icon className="h-3.5 w-3.5" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {label} view
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
};
