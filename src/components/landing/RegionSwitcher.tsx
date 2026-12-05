/**
 * RegionSwitcher — small pill in the landing page that surfaces the detected
 * region and lets visitors override it. Keeps personalization transparent.
 */
import React from 'react';
import { Globe } from 'lucide-react';
import { useRegionContext } from '@/contexts/RegionContext';
import {
  SUPPORTED_REGIONS,
  getRegionContent,
  type RegionKey,
} from '@/content/landing/regions';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export const RegionSwitcher: React.FC<{ className?: string }> = ({ className }) => {
  const { region, content, source, setRegion } = useRegionContext();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Change region"
          className={
            'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium ' +
            'bg-white/10 backdrop-blur-md border border-white/20 text-white/90 ' +
            'hover:bg-white/15 transition-colors ' +
            (className || '')
          }
        >
          <Globe className="w-3.5 h-3.5" />
          <span>{content.label}</span>
          <span className="text-white/40">·</span>
          <span className="text-white/60 underline-offset-2 underline">change</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[180px]">
        <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">
          Showing content for ({source})
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SUPPORTED_REGIONS.map((r: RegionKey) => (
          <DropdownMenuItem
            key={r}
            onClick={() => setRegion(r)}
            className={r === region ? 'font-semibold' : ''}
          >
            {getRegionContent(r).label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
