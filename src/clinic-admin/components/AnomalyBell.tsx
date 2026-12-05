import React from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Bell, TrendingUp, TrendingDown } from 'lucide-react';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { useBranchFilter } from '@/clinic-admin/hooks/useBranchFilter';
import { useAnomalies } from '@/clinic-admin/hooks/useAnomalies';

export const AnomalyBell: React.FC = () => {
  const { clinicId } = useClinicAdminAuth();
  const { selectedBranchId } = useBranchFilter();
  const { data: anomalies = [] } = useAnomalies(clinicId || undefined, selectedBranchId);
  const count = anomalies.length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className="relative h-9 px-2">
          <Bell className="w-4 h-4" />
          {count > 0 && (
            <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
              {count > 9 ? '9+' : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-4 py-3 border-b border-border">
          <div className="text-sm font-semibold">KPI Anomalies</div>
          <div className="text-xs text-muted-foreground">Metrics &gt;2σ off trend</div>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {count === 0 && (
            <div className="px-4 py-6 text-center text-sm text-muted-foreground">
              No anomalies detected.
            </div>
          )}
          {anomalies.map((a) => (
            <div key={a.id} className="px-4 py-3 border-b border-border last:border-0 flex items-start gap-2">
              {a.direction === 'down' ? (
                <TrendingDown className="w-4 h-4 text-destructive mt-0.5" />
              ) : (
                <TrendingUp className="w-4 h-4 text-scoring-good mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{a.metric_label || a.metric}</div>
                <div className="text-xs text-muted-foreground">
                  {new Date(a.detected_for).toLocaleDateString()} ·{' '}
                  <Badge variant="outline" className="text-[10px] py-0">
                    z={a.z_score?.toFixed(1) ?? '—'}
                  </Badge>
                </div>
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default AnomalyBell;
