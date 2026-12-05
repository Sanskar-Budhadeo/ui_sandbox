import React from 'react';
import { Languages } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LanguageSettingsCard } from './LanguageSettingsCard';

/** Compact header button opening the App + Report language settings. */
export const LanguageMenuButton: React.FC<{ className?: string; deviceOnly?: boolean }> = ({ className, deviceOnly }) => (
  <Popover>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="icon" aria-label="Language settings" className={cn('h-8 w-8', className)}>
        <Languages className="h-4 w-4" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-80 p-0 border-0 bg-transparent shadow-xl">
      <LanguageSettingsCard deviceOnly={deviceOnly} />
    </PopoverContent>
  </Popover>
);
