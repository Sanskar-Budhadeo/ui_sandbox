import React from 'react';
import { AlertTriangle, AlertCircle, Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ClinicalQuickViewProps {
  primaryConcerns: string[];
  treatmentPriority: string;
  riskProfiling?: {
    pih_risk?: { score: number; assessment: string };
    keloid_risk?: { score: number; assessment: string };
    photosensitivity_risk?: { score: number; assessment: string };
  };
}

const getRiskColor = (score: number) => {
  if (score >= 7) return 'text-scoring-critical bg-scoring-critical/10 border-scoring-critical';
  if (score >= 5) return 'text-scoring-poor bg-scoring-poor/10 border-scoring-poor';
  if (score >= 3) return 'text-scoring-average bg-scoring-average/10 border-scoring-average';
  return 'text-scoring-good bg-scoring-good/10 border-scoring-good';
};

export const ClinicalQuickView: React.FC<ClinicalQuickViewProps> = ({
  primaryConcerns,
  treatmentPriority,
  riskProfiling
}) => {
  const isUrgent = treatmentPriority === 'High' || treatmentPriority === 'Urgent';

  return (
    <div className={cn(
      'rounded-xl border-2 p-4 print:border-gray-300',
      isUrgent ? 'border-scoring-critical bg-scoring-critical/5' : 'border-scoring-average bg-scoring-average/5'
    )}>
      <div className="flex items-start gap-3 mb-4">
        <div className={cn(
          'w-10 h-10 rounded-xl flex items-center justify-center',
          isUrgent ? 'bg-scoring-critical text-white' : 'bg-scoring-average text-white'
        )}>
          {isUrgent ? <AlertTriangle className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
        </div>
        <div className="flex-1">
          <h3 className="font-bold text-gray-900 text-base mb-1">Clinical Alert Status</h3>
          <p className={cn(
            'text-sm font-semibold',
            isUrgent ? 'text-scoring-critical' : 'text-scoring-average'
          )}>
            Priority: {treatmentPriority}
          </p>
        </div>
      </div>

      {primaryConcerns.length > 0 && (
        <div className="mb-4">
          <h4 className="text-xs font-bold text-gray-700 mb-2 uppercase tracking-wide">Critical Findings</h4>
          <div className="space-y-1.5">
            {primaryConcerns.map((concern, idx) => (
              <div key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                <AlertCircle className="w-4 h-4 text-scoring-critical flex-shrink-0 mt-0.5" />
                <span>{concern}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {riskProfiling && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-3 border-t border-gray-200">
          {riskProfiling.pih_risk && (
            <div className={cn('p-2 rounded-lg border text-center', getRiskColor(riskProfiling.pih_risk.score))}>
              <div className="text-xs font-medium mb-0.5">PIH Risk</div>
              <div className="text-lg font-bold">{riskProfiling.pih_risk.score.toFixed(1)}</div>
            </div>
          )}
          {riskProfiling.keloid_risk && (
            <div className={cn('p-2 rounded-lg border text-center', getRiskColor(riskProfiling.keloid_risk.score))}>
              <div className="text-xs font-medium mb-0.5">Keloid Risk</div>
              <div className="text-lg font-bold">{riskProfiling.keloid_risk.score.toFixed(1)}</div>
            </div>
          )}
          {riskProfiling.photosensitivity_risk && (
            <div className={cn('p-2 rounded-lg border text-center', getRiskColor(riskProfiling.photosensitivity_risk.score))}>
              <div className="text-xs font-medium mb-0.5">Photosensitivity</div>
              <div className="text-lg font-bold">{riskProfiling.photosensitivity_risk.score.toFixed(1)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
