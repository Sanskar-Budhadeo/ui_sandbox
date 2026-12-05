import React from 'react';
import { FacialZoneMap, ZoneAnalysis } from '@/types/skin-analysis';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConsumerFaceZoneMapProps {
  zoneMap?: FacialZoneMap;
}

const getSeverityColor = (severity: number): string => {
  if (severity <= 3) return 'bg-scoring-excellent/20 border-scoring-excellent/40';
  if (severity <= 5) return 'bg-scoring-good/20 border-scoring-good/40';
  if (severity <= 7) return 'bg-scoring-average/20 border-scoring-average/40';
  return 'bg-scoring-poor/20 border-scoring-poor/40';
};

const getSeverityLabel = (severity: number): string => {
  if (severity <= 3) return 'Healthy';
  if (severity <= 5) return 'Mild';
  if (severity <= 7) return 'Moderate';
  return 'Focus Area';
};

interface ZoneCardProps {
  name: string;
  zone?: ZoneAnalysis;
}

const ZoneCard: React.FC<ZoneCardProps> = ({ name, zone }) => {
  if (!zone) return null;
  
  const severity = zone.severity || 0;
  const topConcern = zone.concerns?.[0] || 'No issues';
  const topTreatment = zone.treatments?.[0];

  return (
    <div className={cn(
      "p-2 rounded-lg border text-center",
      getSeverityColor(severity)
    )}>
      <p className="text-xs font-medium text-foreground">{name}</p>
      <p className="text-[10px] text-muted-foreground mt-0.5">{topConcern}</p>
    </div>
  );
};

export const ConsumerFaceZoneMap: React.FC<ConsumerFaceZoneMapProps> = ({ zoneMap }) => {
  if (!zoneMap) return null;

  const priorityZones = zoneMap.priority_zones || [];
  const hasIssues = priorityZones.length > 0;

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-base">🗺️</span>
        <h3 className="text-sm font-semibold text-foreground">Face Zone Map</h3>
      </div>

      {/* Simple Grid Layout for Face Zones */}
      <div className="space-y-2">
        {/* T-Zone Row */}
        <div className="flex justify-center">
          <div className="w-24">
            <ZoneCard name="T-Zone" zone={zoneMap.t_zone} />
          </div>
        </div>

        {/* Middle Row - Cheeks and Periocular */}
        <div className="flex justify-center gap-2">
          <div className="w-20">
            <ZoneCard name="Left" zone={zoneMap.cheeks} />
          </div>
          <div className="w-20">
            <ZoneCard name="Eyes" zone={zoneMap.periocular_area} />
          </div>
          <div className="w-20">
            <ZoneCard name="Right" zone={zoneMap.cheeks} />
          </div>
        </div>

        {/* U-Zone and Jawline Row */}
        <div className="flex justify-center gap-2">
          <div className="w-24">
            <ZoneCard name="U-Zone" zone={zoneMap.u_zone} />
          </div>
          <div className="w-24">
            <ZoneCard name="Jawline" zone={zoneMap.jawline} />
          </div>
        </div>

        {/* Neck */}
        <div className="flex justify-center">
          <div className="w-28">
            <ZoneCard name="Neck" zone={zoneMap.neck} />
          </div>
        </div>
      </div>

      {/* Priority Zones Alert */}
      {hasIssues && (
        <div className="mt-4 p-2.5 bg-scoring-average/10 rounded-lg border border-scoring-average/20">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-scoring-average shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-medium text-foreground">Priority Focus Areas</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                {priorityZones.map(z => z.replace(/_/g, ' ')).join(', ')}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex items-center justify-center gap-3 mt-3 pt-3 border-t border-border">
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-scoring-excellent/40" />
          <span className="text-[10px] text-muted-foreground">Healthy</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-scoring-good/40" />
          <span className="text-[10px] text-muted-foreground">Mild</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-scoring-average/40" />
          <span className="text-[10px] text-muted-foreground">Moderate</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-2 rounded-full bg-scoring-poor/40" />
          <span className="text-[10px] text-muted-foreground">Focus</span>
        </div>
      </div>
    </div>
  );
};
