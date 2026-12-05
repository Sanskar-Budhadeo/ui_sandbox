import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, TrendingUp, TrendingDown, X, RefreshCw } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import {
  useKpiAnomalies,
  useAcknowledgeAnomaly,
  useRunAnomalyDetection,
  type KpiAnomaly,
} from '@/clinic-admin/hooks/useKpiAnomalies';
import { format, parseISO } from 'date-fns';

interface Props {
  /** Limit which metrics this banner shows. If omitted, shows all unacknowledged. */
  metrics?: string[];
  /** Optional title override. */
  title?: string;
}

export const AnomalyBanner: React.FC<Props> = ({ metrics, title }) => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const { data, isLoading } = useKpiAnomalies(clinicId || undefined, selectedBranchId);
  const ack = useAcknowledgeAnomaly();
  const run = useRunAnomalyDetection();

  const filtered = (data || []).filter((a) => !metrics || metrics.includes(a.metric));
  if (!clinicId) return null;
  if (isLoading) return null;
  if (filtered.length === 0) {
    return (
      <div className="flex justify-end">
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs text-muted-foreground"
          onClick={() => run.mutate()}
          disabled={run.isPending}
        >
          <RefreshCw className={`w-3 h-3 mr-1 ${run.isPending ? 'animate-spin' : ''}`} />
          Scan for anomalies
        </Button>
      </div>
    );
  }

  const hasCritical = filtered.some((a) => a.severity === 'critical');
  const toneCard = hasCritical
    ? 'border-scoring-poor/50 bg-scoring-poor/5'
    : 'border-scoring-average/50 bg-scoring-average/5';
  const toneIcon = hasCritical ? 'text-scoring-poor' : 'text-scoring-average';

  return (
    <Card className={`${toneCard} p-3`}>
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className={`w-4 h-4 ${toneIcon}`} />
          <span className="font-medium text-sm">{title || 'Today\'s anomalies'}</span>
          <Badge variant="secondary" className="text-[10px]">{filtered.length}</Badge>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="h-7 text-xs"
          onClick={() => run.mutate()}
          disabled={run.isPending}
        >
          <RefreshCw className={`w-3 h-3 mr-1 ${run.isPending ? 'animate-spin' : ''}`} />
          Rescan
        </Button>
      </div>
      <div className="space-y-1.5">
        {filtered.map((a) => (
          <AnomalyRow key={a.id} a={a} onAck={() => ack.mutate(a.id)} />
        ))}
      </div>
    </Card>
  );
};

const AnomalyRow: React.FC<{ a: KpiAnomaly; onAck: () => void }> = ({ a, onAck }) => {
  const Icon = a.direction === 'up' ? TrendingUp : TrendingDown;
  const tone = a.severity === 'critical' ? 'text-scoring-poor' : 'text-scoring-average';
  const pctVsBaseline = a.baseline_mean
    ? ((a.value - a.baseline_mean) / a.baseline_mean) * 100
    : 0;
  return (
    <div className="flex items-center justify-between gap-2 text-xs bg-background/60 rounded px-2 py-1.5">
      <div className="flex items-center gap-2 flex-1 min-w-0">
        <Icon className={`w-3.5 h-3.5 ${tone}`} />
        <Badge
          variant="outline"
          className={`text-[9px] uppercase px-1 py-0 ${
            a.severity === 'critical'
              ? 'border-scoring-poor/50 text-scoring-poor'
              : 'border-scoring-average/50 text-scoring-average'
          }`}
        >
          {a.severity}
        </Badge>
        <span className="font-medium capitalize">{a.metric_label || a.metric}</span>
        {a.branch_id && (
          <Badge variant="secondary" className="text-[9px] px-1 py-0">branch</Badge>
        )}
        <span className="text-muted-foreground">on {format(parseISO(a.detected_for), 'dd MMM')}</span>
        <span className={tone}>
          {pctVsBaseline > 0 ? '+' : ''}{pctVsBaseline.toFixed(0)}% vs 30d avg
        </span>
        <span className="text-muted-foreground">(z={a.z_score.toFixed(1)})</span>
      </div>
      <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={onAck}>
        <X className="w-3 h-3" />
      </Button>
    </div>
  );
};

export default AnomalyBanner;
