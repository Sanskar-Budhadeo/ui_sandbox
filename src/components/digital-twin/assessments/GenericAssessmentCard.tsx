import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface GenericAssessmentCardProps {
  data: Record<string, any>;
}

const KNOWN_SUMMARY_KEYS = ['clinical_summary', 'summary', 'description', 'overview', 'analysis_summary', 'ai_notes', 'notes'];
const KNOWN_SCORE_KEYS = ['overall_score', 'score', 'confidence', 'confidence_score', 'rating'];
const KNOWN_LIST_KEYS = ['recommendations', 'care_tips', 'warnings', 'key_findings', 'next_steps', 'areas_of_concern'];

const formatKey = (key: string) =>
  key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const ScoreDisplay: React.FC<{ label: string; value: number }> = ({ label, value }) => {
  const color = value >= 85 ? 'text-scoring-excellent' :
    value >= 70 ? 'text-scoring-good' :
    value >= 50 ? 'text-scoring-average' :
    'text-scoring-poor';
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/30 last:border-0">
      <span className="text-xs text-muted-foreground">{formatKey(label)}</span>
      <span className={cn("text-sm font-semibold", color)}>{value}%</span>
    </div>
  );
};

const ListDisplay: React.FC<{ label: string; items: string[] }> = ({ label, items }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{formatKey(label)}</p>
    <ul className="space-y-1">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-xs">
          <span className="mt-1 w-1 h-1 rounded-full bg-primary shrink-0" />
          <span>{String(item)}</span>
        </li>
      ))}
    </ul>
  </div>
);

const ObjectDisplay: React.FC<{ label: string; obj: Record<string, any> }> = ({ label, obj }) => (
  <div className="space-y-1.5">
    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{formatKey(label)}</p>
    <div className="rounded-md border border-border/50 bg-muted/20 p-2 space-y-1">
      {Object.entries(obj).map(([k, v]) => (
        <div key={k} className="flex items-start justify-between gap-2 text-xs">
          <span className="text-muted-foreground shrink-0">{formatKey(k)}</span>
          <span className="font-medium text-right">
            {typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—')}
          </span>
        </div>
      ))}
    </div>
  </div>
);

export const GenericAssessmentCard: React.FC<GenericAssessmentCardProps> = ({ data }) => {
  if (!data || typeof data !== 'object') {
    return <p className="text-xs text-muted-foreground italic">No assessment data available.</p>;
  }

  const summaries: { key: string; value: string }[] = [];
  const scores: { key: string; value: number }[] = [];
  const lists: { key: string; value: string[] }[] = [];
  const objects: { key: string; value: Record<string, any> }[] = [];
  const scalars: { key: string; value: string }[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (value == null) continue;

    if (KNOWN_SUMMARY_KEYS.includes(key) && typeof value === 'string') {
      summaries.push({ key, value });
    } else if (KNOWN_SCORE_KEYS.includes(key) && typeof value === 'number') {
      scores.push({ key, value });
    } else if ((KNOWN_LIST_KEYS.includes(key) || Array.isArray(value)) && Array.isArray(value)) {
      lists.push({ key, value: value.map(String) });
    } else if (typeof value === 'object' && !Array.isArray(value)) {
      objects.push({ key, value });
    } else if (typeof value === 'number' && (key.includes('score') || key.includes('percent') || key.includes('rating'))) {
      scores.push({ key, value });
    } else if (typeof value === 'string' && value.length > 100) {
      summaries.push({ key, value });
    } else {
      scalars.push({ key, value: String(value) });
    }
  }

  return (
    <div className="space-y-4">
      {/* Scores */}
      {scores.length > 0 && (
        <Card variant="minimal">
          <CardContent className="p-3">
            {scores.map(s => <ScoreDisplay key={s.key} label={s.key} value={s.value} />)}
          </CardContent>
        </Card>
      )}

      {/* Summaries */}
      {summaries.map(s => (
        <div key={s.key} className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{formatKey(s.key)}</p>
          <p className="text-sm leading-relaxed">{s.value}</p>
        </div>
      ))}

      {/* Scalar values as badges */}
      {scalars.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {scalars.map(s => (
            <Badge key={s.key} variant="secondary" className="text-xs">
              <span className="text-muted-foreground mr-1">{formatKey(s.key)}:</span>
              {s.value}
            </Badge>
          ))}
        </div>
      )}

      {/* Lists */}
      {lists.map(l => <ListDisplay key={l.key} label={l.key} items={l.value} />)}

      {/* Nested objects */}
      {objects.map(o => <ObjectDisplay key={o.key} label={o.key} obj={o.value} />)}
    </div>
  );
};
