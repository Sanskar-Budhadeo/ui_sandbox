import React from 'react';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Check, X } from 'lucide-react';
import { KEY_LABEL, MANDATORY_KEYS, type VisitCompletenessRow } from '../hooks/useVisitCompleteness';

interface Props { row?: VisitCompletenessRow; loading?: boolean; }

const VisitCompletenessBadge: React.FC<Props> = ({ row, loading }) => {
  if (loading) return <span className="text-xs text-muted-foreground">…</span>;
  if (!row) return <span className="text-xs text-muted-foreground">-</span>;
  const { presentCount, totalCount, missing, counts } = row;
  const pct = presentCount / totalCount;
  const tone =
    pct === 1 ? 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' :
    pct >= 0.75 ? 'bg-scoring-good/10 text-scoring-good border-scoring-good/30' :
    pct >= 0.5 ? 'bg-scoring-average/10 text-scoring-average border-scoring-average/30' :
    'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30';

  return (
    <TooltipProvider delayDuration={120}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={`text-xs cursor-help ${tone}`}>
            {presentCount}/{totalCount}
            {missing.length > 0 && <span className="ml-1 opacity-70">· {missing.length} missing</span>}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="left" className="max-w-xs p-2">
          <div className="text-xs font-medium mb-1.5">Visit completeness</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {MANDATORY_KEYS.map(k => {
              const ok = (counts[k] || 0) > 0;
              return (
                <div key={k} className="flex items-center gap-1.5 text-xs">
                  {ok
                    ? <Check className="h-3 w-3 text-scoring-excellent" />
                    : <X className="h-3 w-3 text-scoring-poor" />}
                  <span className={ok ? '' : 'text-muted-foreground'}>{KEY_LABEL[k]}</span>
                  {ok && counts[k] > 1 && <span className="text-muted-foreground">×{counts[k]}</span>}
                </div>
              );
            })}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default VisitCompletenessBadge;
