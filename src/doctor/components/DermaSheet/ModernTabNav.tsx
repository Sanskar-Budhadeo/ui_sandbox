import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

export interface TabItem {
  value: string;
  label: string;
  icon: LucideIcon;
  hasData?: boolean;
  isAI?: boolean;
  badge?: { count: number; variant: 'pending' | 'completed' };
  hidden?: boolean;
}

interface ModernTabNavProps {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (value: string) => void;
}

export const ModernTabNav: React.FC<ModernTabNavProps> = ({
  tabs,
  activeTab,
  onTabChange,
}) => {
  const visibleTabs = tabs.filter((t) => !t.hidden);

  // Calculate completion for progress bar
  const completableTabs = visibleTabs.filter(t => !['billing', 'counselling', 'ai-counselling', 'procedure', 'lab'].includes(t.value));
  const completedCount = completableTabs.filter(t => t.hasData).length;
  const completionPercent = completableTabs.length > 0 ? Math.round((completedCount / completableTabs.length) * 100) : 0;

  return (
    <div className="relative">
      {/* Segmented control container */}
      <div className="px-3 pt-3 pb-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/50 border border-border/40 overflow-x-auto scrollbar-none">
          {visibleTabs.map((tab, index) => {
            const isActive = activeTab === tab.value;
            const Icon = tab.icon;

            return (
              <Tooltip key={tab.value}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => onTabChange(tab.value)}
                    className={cn(
                      'relative flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-all duration-200 whitespace-nowrap outline-none select-none flex-shrink-0',
                      !isActive && 'text-muted-foreground hover:text-foreground hover:bg-background/60',
                    )}
                  >
                    {/* Active segment background */}
                    {isActive && (
                      <motion.div
                        layoutId="dermasheet-segment"
                        className={cn(
                          'absolute inset-0 rounded-lg shadow-sm',
                          tab.isAI
                            ? 'bg-gradient-to-r from-primary/90 to-primary/70 shadow-[0_0_12px_hsl(var(--primary)/0.2)]'
                            : 'bg-background shadow-[0_1px_3px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.6)]'
                        )}
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      />
                    )}

                    {/* AI shimmer */}
                    {isActive && tab.isAI && (
                      <motion.div
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-transparent via-white/15 to-transparent"
                        initial={{ x: '-100%' }}
                        animate={{ x: '200%' }}
                        transition={{ duration: 2.5, repeat: Infinity, repeatDelay: 4, ease: 'easeInOut' }}
                      />
                    )}

                    <span className={cn(
                      'relative z-10 flex items-center gap-1.5',
                      isActive && (tab.isAI ? 'text-primary-foreground' : 'text-foreground')
                    )}>
                      <Icon className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{tab.label}</span>

                      {/* Keyboard hint */}
                      {index < 7 && !isActive && (
                        <kbd className="hidden lg:inline-flex h-4 min-w-[16px] items-center justify-center rounded bg-muted/80 px-1 text-[9px] font-mono text-muted-foreground/60 border border-border/30">
                          {index + 1}
                        </kbd>
                      )}

                      {/* Completion dot */}
                      {tab.hasData && !isActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-scoring-excellent" />
                      )}

                      {/* Badge */}
                      {tab.badge && tab.badge.count > 0 && (
                        <Badge className={cn(
                          'h-4 px-1 text-[9px] font-bold rounded-full leading-none',
                          isActive
                            ? 'bg-primary-foreground/20 text-primary-foreground border-primary-foreground/30'
                            : tab.badge.variant === 'pending'
                              ? 'bg-scoring-average/15 text-scoring-average border-scoring-average/20'
                              : 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/20'
                        )}>
                          {tab.badge.count}
                        </Badge>
                      )}

                      {/* AI sparkle on active */}
                      {tab.isAI && isActive && (
                        <motion.span
                          initial={{ scale: 0, rotate: -180 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{ type: 'spring', stiffness: 300 }}
                        >
                          <Sparkles className="h-3 w-3" />
                        </motion.span>
                      )}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  {tab.label}{index < 7 ? ` (Alt+${index + 1})` : ''}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </div>

      {/* SOAP Completion progress bar */}
      <div className="px-4 pb-2">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1 rounded-full bg-muted/60 overflow-hidden">
            <motion.div
              className={cn(
                'h-full rounded-full',
                completionPercent >= 75 ? 'bg-scoring-excellent' :
                completionPercent >= 50 ? 'bg-scoring-good' :
                completionPercent >= 25 ? 'bg-scoring-average' : 'bg-muted-foreground/30'
              )}
              initial={{ width: 0 }}
              animate={{ width: `${completionPercent}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
            />
          </div>
          <span className={cn(
            'text-[10px] font-medium tabular-nums',
            completionPercent >= 75 ? 'text-scoring-excellent' :
            completionPercent >= 50 ? 'text-scoring-good' : 'text-muted-foreground'
          )}>
            {completionPercent}%
          </span>
        </div>
      </div>
    </div>
  );
};
