import React from 'react';
import { EnvironmentalImpact } from '@/types/skin-analysis';
import { Sun, Wind, Shield, ThermometerSun } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConsumerEnvironmentalRiskProps {
  environmentalImpact?: EnvironmentalImpact;
}

const getSensitivityLevel = (value: number): { label: string; color: string } => {
  if (value >= 80) return { label: 'Very High', color: 'text-scoring-critical' };
  if (value >= 60) return { label: 'High', color: 'text-scoring-poor' };
  if (value >= 40) return { label: 'Moderate', color: 'text-scoring-average' };
  if (value >= 20) return { label: 'Low', color: 'text-scoring-good' };
  return { label: 'Very Low', color: 'text-scoring-excellent' };
};

const getBarrierLevel = (value: number): { label: string; color: string } => {
  if (value >= 80) return { label: 'Strong', color: 'text-scoring-excellent' };
  if (value >= 60) return { label: 'Good', color: 'text-scoring-good' };
  if (value >= 40) return { label: 'Fair', color: 'text-scoring-average' };
  if (value >= 20) return { label: 'Weak', color: 'text-scoring-poor' };
  return { label: 'Compromised', color: 'text-scoring-critical' };
};

interface MetricRowProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  levelInfo: { label: string; color: string };
  recommendation?: string;
}

const MetricRow: React.FC<MetricRowProps> = ({ icon, label, value, levelInfo, recommendation }) => (
  <div className="flex items-start gap-3 py-2.5">
    <div className="shrink-0 mt-0.5">{icon}</div>
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-foreground">{label}</span>
        <div className="flex items-center gap-1.5">
          <span className={cn("text-xs font-semibold", levelInfo.color)}>{levelInfo.label}</span>
          <span className="text-[10px] text-muted-foreground">({value}/100)</span>
        </div>
      </div>
      {recommendation && (
        <p className="text-[10px] text-muted-foreground mt-0.5 leading-relaxed">{recommendation}</p>
      )}
    </div>
  </div>
);

export const ConsumerEnvironmentalRisk: React.FC<ConsumerEnvironmentalRiskProps> = ({ environmentalImpact }) => {
  if (!environmentalImpact) return null;

  const { uv_sensitivity, pollution_sensitivity, barrier_function, climate_recommendations, damage_markers } = environmentalImpact;

  const uvLevel = getSensitivityLevel(uv_sensitivity || 0);
  const pollutionLevel = getSensitivityLevel(pollution_sensitivity || 0);
  const barrierLevel = getBarrierLevel(barrier_function || 0);

  // Generate recommendations based on sensitivity levels
  const getUvRecommendation = (level: number): string => {
    if (level >= 70) return 'Use SPF 50+ daily, reapply every 2 hours';
    if (level >= 50) return 'Use SPF 30+ daily, avoid peak sun hours';
    return 'Daily SPF 15+ is sufficient for protection';
  };

  const getPollutionRecommendation = (level: number): string => {
    if (level >= 70) return 'Use antioxidant serum AM, double cleanse PM';
    if (level >= 50) return 'Antioxidant serum recommended in morning';
    return 'Standard cleansing routine is adequate';
  };

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-base">🌍</span>
        <h3 className="text-sm font-semibold text-foreground">Environmental Protection</h3>
      </div>

      <div className="divide-y divide-border">
        <MetricRow
          icon={<Sun className="h-4 w-4 text-scoring-average" />}
          label="UV Sensitivity"
          value={uv_sensitivity || 0}
          levelInfo={uvLevel}
          recommendation={getUvRecommendation(uv_sensitivity || 0)}
        />
        
        <MetricRow
          icon={<Wind className="h-4 w-4 text-muted-foreground" />}
          label="Pollution Sensitivity"
          value={pollution_sensitivity || 0}
          levelInfo={pollutionLevel}
          recommendation={getPollutionRecommendation(pollution_sensitivity || 0)}
        />
        
        <MetricRow
          icon={<Shield className="h-4 w-4 text-category-skin" />}
          label="Barrier Function"
          value={barrier_function || 0}
          levelInfo={barrierLevel}
        />
      </div>

      {/* Climate Tips */}
      {climate_recommendations && climate_recommendations.length > 0 && (
        <div className="mt-3 pt-3 border-t border-border">
          <div className="flex items-center gap-1.5 mb-2">
            <ThermometerSun className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground">Climate Tips</span>
          </div>
          <ul className="space-y-1">
            {climate_recommendations.slice(0, 3).map((tip, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <span className="text-[10px] text-muted-foreground mt-0.5">•</span>
                <span className="text-[10px] text-muted-foreground leading-relaxed">{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Damage Markers Warning */}
      {damage_markers && damage_markers.length > 0 && (
        <div className="mt-3 p-2 bg-scoring-average/10 rounded-lg">
          <p className="text-[10px] font-medium text-scoring-average">
            ⚠️ Detected: {damage_markers.slice(0, 2).join(', ')}
          </p>
        </div>
      )}
    </div>
  );
};
