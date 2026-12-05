import React, { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Images, ExternalLink, GitCompare } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLastScanSessions, type ScanSession } from '@/hooks/useLastScanSessions';
import { cn } from '@/lib/utils';

interface Props {
  patientId: string;
}

/**
 * Before/After comparison card surfaced inside StartVisitDrawer when the
 * appointment is a follow-up. Lets the doctor quickly pick a baseline scan
 * session and review the available images side-by-side with the current
 * visit's scan (or just preview baselines if today's scan isn't done yet).
 */
export const BeforeAfterPanel: React.FC<Props> = ({ patientId }) => {
  const navigate = useNavigate();
  const { data: sessions = [], isLoading } = useLastScanSessions(patientId, 5);

  const baselineDefaultId = sessions[1]?.id || sessions[0]?.id || '';
  const currentDefaultId = sessions[0]?.id || '';

  const [baselineId, setBaselineId] = useState<string>(baselineDefaultId);
  const [currentId, setCurrentId] = useState<string>(currentDefaultId);

  React.useEffect(() => {
    if (!baselineId && baselineDefaultId) setBaselineId(baselineDefaultId);
    if (!currentId && currentDefaultId) setCurrentId(currentDefaultId);
  }, [baselineDefaultId, currentDefaultId]); // eslint-disable-line

  const baseline = useMemo(
    () => sessions.find((s) => s.id === baselineId) || null,
    [sessions, baselineId]
  );
  const current = useMemo(
    () => sessions.find((s) => s.id === currentId) || null,
    [sessions, currentId]
  );

  const commonKeys = useMemo(() => {
    if (!baseline || !current) return [];
    const baseKeys = new Set(baseline.images.map((i) => i.key));
    return current.images.filter((i) => baseKeys.has(i.key)).map((i) => i.key);
  }, [baseline, current]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">
        Loading prior scans…
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground flex items-center gap-2">
        <Images className="h-3.5 w-3.5" /> No prior scans available for comparison.
      </div>
    );
  }

  const formatLabel = (s: ScanSession) =>
    `${s.sessionType === 'facial' ? 'Face' : 'Hair'} · ${format(parseISO(s.createdAt), 'PP')} · ${s.images.length} img`;

  return (
    <div className="rounded-lg border bg-category-cosmetic-light/40 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-sm font-medium">
          <GitCompare className="h-4 w-4 text-category-cosmetic" />
          Before / After
        </div>
        <Badge variant="outline" className="text-[10px]">Follow-up</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Baseline</p>
          <Select value={baselineId} onValueChange={setBaselineId}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pick session" /></SelectTrigger>
            <SelectContent>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">{formatLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Current</p>
          <Select value={currentId} onValueChange={setCurrentId}>
            <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Pick session" /></SelectTrigger>
            <SelectContent>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id} className="text-xs">{formatLabel(s)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {baseline && current && commonKeys.length > 0 ? (
        <div className="space-y-1.5">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            {commonKeys.length} matching angle{commonKeys.length === 1 ? '' : 's'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {commonKeys.slice(0, 3).map((k) => {
              const b = baseline.images.find((i) => i.key === k)!;
              const c = current.images.find((i) => i.key === k)!;
              return (
                <div key={k} className="space-y-0.5">
                  <div className="grid grid-cols-2 gap-0.5 rounded overflow-hidden border">
                    <img src={b.url} alt={`before ${k}`} className="aspect-square object-cover" loading="lazy" />
                    <img src={c.url} alt={`after ${k}`} className="aspect-square object-cover" loading="lazy" />
                  </div>
                  <p className="text-[9px] text-center capitalize text-muted-foreground">{k}</p>
                </div>
              );
            })}
          </div>
        </div>
      ) : baseline && !current ? (
        <p className={cn('text-[11px] text-muted-foreground')}>
          Current visit scan not done yet. Complete the scan step to see the comparison.
        </p>
      ) : baseline && current && commonKeys.length === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          No matching image angles between sessions.
        </p>
      ) : null}

      <Button
        size="sm"
        variant="outline"
        className="w-full h-7 gap-1.5 text-xs"
        onClick={() => navigate(`/doctor/progress-photos/${patientId}`)}
      >
        <ExternalLink className="h-3 w-3" />
        Open full comparison
      </Button>
    </div>
  );
};

export default BeforeAfterPanel;
