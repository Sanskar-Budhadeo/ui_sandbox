import React from 'react';
import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProfileHubCardProps {
  icon: LucideIcon;
  label: string;
  description?: string;
  /** Tailwind background class for the icon tile, e.g. "bg-foreground" */
  accentClass?: string;
  /** Tailwind text class for the icon glyph, defaults to text-background */
  iconTextClass?: string;
  /** When true, applies primary-tinted border/background to feature the tile */
  highlight?: boolean;
  /** Optional small badge text shown top-right (e.g. "PRO", "New") */
  badge?: string;
  onClick: () => void;
}

/**
 * Redesigned consumer Profile hub card.
 * - Taller, more premium feel with layered accent corner
 * - Stronger typography hierarchy
 * - Subtle hover lift + arrow reveal
 */
export const ProfileHubCard: React.FC<ProfileHubCardProps> = ({
  icon: Icon,
  label,
  description,
  accentClass = 'bg-foreground',
  iconTextClass = 'text-background',
  highlight = false,
  badge,
  onClick,
}) => {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group relative w-full text-left overflow-hidden',
        'rounded-2xl border bg-card',
        'p-3 h-[108px] flex flex-col',
        'shadow-[0_1px_2px_rgba(0,0,0,0.04)]',
        'transition-all duration-300',
        'hover:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.12)] hover:-translate-y-0.5',
        'active:scale-[0.98] active:translate-y-0',
        highlight
          ? 'border-primary/40 bg-gradient-to-br from-primary/[0.06] to-transparent'
          : 'border-border/70 hover:border-foreground/20',
      )}
    >
      {/* Decorative accent blob */}
      <div
        aria-hidden
        className={cn(
          'absolute -top-6 -right-6 h-16 w-16 rounded-full opacity-[0.08]',
          'transition-all duration-500 group-hover:scale-125 group-hover:opacity-[0.14]',
          accentClass,
        )}
      />

      {/* Top row: icon + arrow */}
      <div className="relative flex items-start justify-between">
        <div
          className={cn(
            'h-8 w-8 rounded-lg flex items-center justify-center',
            'shadow-sm ring-1 ring-black/5',
            'transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-4deg]',
            accentClass,
          )}
        >
          <Icon className={cn('h-4 w-4', iconTextClass)} strokeWidth={2.25} />
        </div>

        {badge ? (
          <span className="text-[9px] font-bold tracking-wider uppercase px-1.5 py-0.5 rounded-md bg-foreground text-background">
            {badge}
          </span>
        ) : (
          <ArrowUpRight
            className={cn(
              'h-4 w-4 text-muted-foreground/40',
              'transition-all duration-300',
              'group-hover:text-foreground group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
            )}
          />
        )}
      </div>

      {/* Bottom: label + description */}
      <div className="relative mt-auto pt-3">
        <div
          className={cn(
            'text-sm font-semibold leading-tight tracking-tight',
            highlight ? 'text-primary' : 'text-foreground',
          )}
        >
          {label}
        </div>
        {description && (
          <div className="text-[11px] text-muted-foreground mt-1 line-clamp-1">
            {description}
          </div>
        )}
      </div>
    </button>
  );
};
