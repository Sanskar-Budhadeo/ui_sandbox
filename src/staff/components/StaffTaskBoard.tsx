import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, AlertCircle, Clock, ArrowRight, ListChecks } from 'lucide-react';
import { cn } from '@/lib/utils';
import { staffRoleLabel } from '@/config/roleConfig';
import { useStaffPendingTasks, StaffTask } from '../hooks/useStaffPendingTasks';

const toneStyles: Record<StaffTask['tone'], { wrap: string; icon: string }> = {
  urgent: { wrap: 'border-destructive/30 bg-destructive/5', icon: 'text-destructive' },
  attention: {
    wrap: 'border-scoring-average/30 bg-scoring-average/5',
    icon: 'text-scoring-average',
  },
  calm: { wrap: 'border-border bg-muted/40', icon: 'text-muted-foreground' },
};

interface StaffTaskBoardProps {
  /** Plain-language shortcuts for this screen, shown under the pending list. */
  quickLinks?: Array<{ label: string; description?: string; to: string }>;
  className?: string;
}

/**
 * One-page "what needs doing right now" panel shared by the receptionist,
 * pharmacy, support and billing screens. Everything is written the way a
 * staff member would say it out loud — no jargon, no counts without meaning.
 */
export const StaffTaskBoard = ({ quickLinks = [], className }: StaffTaskBoardProps) => {
  const navigate = useNavigate();
  const { tasks, loading, role } = useStaffPendingTasks();

  const urgent = tasks.filter((t) => t.tone === 'urgent').length;

  return (
    <Card className={cn('border-border/70', className)}>
      <CardContent className="p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ListChecks className="h-5 w-5 text-primary" />
            <h2 className="text-base font-semibold">What needs doing now</h2>
            {role && (
              <Badge variant="secondary" className="text-[11px]">
                {staffRoleLabel(role)}
              </Badge>
            )}
          </div>
          {!loading && (
            <Badge variant={urgent > 0 ? 'destructive' : 'outline'} className="text-[11px]">
              {tasks.length === 0
                ? 'All clear'
                : `${tasks.length} pending${urgent > 0 ? ` · ${urgent} urgent` : ''}`}
            </Badge>
          )}
        </div>

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : tasks.length === 0 ? (
          <div className="flex items-center gap-3 rounded-lg border border-scoring-excellent/30 bg-scoring-excellent/5 p-4">
            <CheckCircle2 className="h-5 w-5 text-scoring-excellent" />
            <div>
              <p className="text-sm font-medium">Nothing is pending on your desk.</p>
              <p className="text-xs text-muted-foreground">
                New work will show up here as soon as it arrives.
              </p>
            </div>
          </div>
        ) : (
          <ul className="space-y-2">
            {tasks.map((task) => {
              const tone = toneStyles[task.tone];
              const Icon = task.tone === 'urgent' ? AlertCircle : Clock;
              return (
                <li
                  key={task.id}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3',
                    tone.wrap
                  )}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Icon className={cn('h-5 w-5 mt-0.5 shrink-0', tone.icon)} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-snug">{task.title}</p>
                      <p className="text-xs text-muted-foreground">{task.hint}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => navigate(task.to)}>
                    {task.actionLabel}
                    <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}

        {quickLinks.length > 0 && (
          <div className="pt-1">
            <p className="text-xs font-medium text-muted-foreground mb-2">
              Common jobs on this screen
            </p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {quickLinks.map((link) => (
                <button
                  key={link.to + link.label}
                  type="button"
                  onClick={() => navigate(link.to)}
                  className="text-left rounded-lg border border-border bg-card p-3 hover:bg-muted/60 transition-colors"
                >
                  <p className="text-sm font-medium">{link.label}</p>
                  {link.description && (
                    <p className="text-xs text-muted-foreground">{link.description}</p>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
