import { useEffect } from 'react';
import { FlaskConical, AlertTriangle, Clock, FileText, ExternalLink } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useLatestLabResults, type LatestLabResult } from '@/hooks/useLatestLabResults';

interface Props {
  patientId: string;
  freshnessDays?: number;
  /** Currently selected lab result ids to be considered in the treatment plan */
  selectedIds?: string[];
  onChange?: (ids: string[], details: LatestLabResult[]) => void;
}

/**
 * Compact panel that shows the *latest* completed lab result per test
 * and lets the clinician decide which ones to factor into the treatment plan.
 */
export function LatestLabsPanel({ patientId, freshnessDays = 90, selectedIds, onChange }: Props) {
  const { data, isLoading } = useLatestLabResults(patientId, { freshnessDays });
  const latest = data || [];

  // Default-select fresh + abnormal labs the first time results arrive
  useEffect(() => {
    if (!latest.length || selectedIds !== undefined) return;
    const defaults = latest.filter((r) => !r.is_stale).map((r) => r.id);
    onChange?.(defaults, latest.filter((r) => defaults.includes(r.id)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latest.length]);

  const toggle = (r: LatestLabResult, checked: boolean) => {
    const current = selectedIds || [];
    const next = checked ? Array.from(new Set([...current, r.id])) : current.filter((id) => id !== r.id);
    onChange?.(next, latest.filter((l) => next.includes(l.id)));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-primary" />
          Latest Lab Results
          <Badge variant="outline" className="ml-auto text-[10px]">
            Fresh ≤ {freshnessDays}d
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : latest.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3 text-center">
            No completed lab results for this patient yet.
          </p>
        ) : (
          latest.map((r) => {
            const checked = (selectedIds || []).includes(r.id);
            return (
              <div
                key={r.id}
                className={`flex items-start gap-3 border rounded-lg p-2.5 ${
                  r.is_stale ? 'bg-muted/30 opacity-80' : 'bg-card'
                }`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={(v) => toggle(r, !!v)}
                  className="mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{r.test_name}</span>
                    {r.is_abnormal && (
                      <Badge className="bg-scoring-poor/10 text-scoring-poor border border-scoring-poor/20 text-[10px] gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        {r.abnormality_type || 'Abnormal'}
                      </Badge>
                    )}
                    {r.is_stale && (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <Clock className="h-3 w-3" />
                        Stale ({r.age_days}d old)
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    <span className={r.is_abnormal ? 'text-scoring-poor font-medium' : ''}>
                      {r.result_value || r.result_numeric || '—'}
                      {r.unit ? ` ${r.unit}` : ''}
                    </span>
                    {r.normal_range && <span className="ml-2">· Normal: {r.normal_range}</span>}
                    <span className="ml-2">· {r.age_days}d ago</span>
                  </div>
                  {r.interpretation && (
                    <p className="text-xs mt-1 text-muted-foreground line-clamp-2">{r.interpretation}</p>
                  )}
                </div>
                {r.attachment_urls?.[0] && (
                  <Button aria-label="View document" variant="ghost" size="icon" className="h-7 w-7" asChild>
                    <a href={r.attachment_urls[0]} target="_blank" rel="noopener noreferrer">
                      <FileText className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                )}
              </div>
            );
          })
        )}
        {latest.some((r) => r.is_stale) && (
          <p className="text-[11px] text-muted-foreground pt-1">
            Stale results are excluded by default. Tick to include in this treatment decision.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
