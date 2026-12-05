import React from 'react';
import { CheckCircle, AlertTriangle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProceduralOption {
  score: number;
  contraindications: string[];
  assessment: string;
}

interface ProceduralSuitabilityMatrixProps {
  proceduralSuitability?: {
    chemical_peels?: ProceduralOption;
    microneedling?: ProceduralOption;
    laser_therapies?: ProceduralOption;
    comedone_extraction?: ProceduralOption;
    isotretinoin?: ProceduralOption;
  };
}

const getSuitabilityIcon = (score: number) => {
  if (score >= 7) return <CheckCircle className="w-4 h-4 text-scoring-excellent" />;
  if (score >= 4) return <AlertTriangle className="w-4 h-4 text-scoring-average" />;
  return <XCircle className="w-4 h-4 text-scoring-critical" />;
};

const getSuitabilityColor = (score: number) => {
  if (score >= 7) return 'border-scoring-excellent bg-scoring-excellent/5';
  if (score >= 4) return 'border-scoring-average bg-scoring-average/5';
  return 'border-scoring-critical bg-scoring-critical/5';
};

const procedureLabels: Record<string, string> = {
  chemical_peels: 'Chemical Peels',
  microneedling: 'Microneedling',
  laser_therapies: 'Laser Therapies',
  comedone_extraction: 'Extraction',
  isotretinoin: 'Isotretinoin'
};

export const ProceduralSuitabilityMatrix: React.FC<ProceduralSuitabilityMatrixProps> = ({
  proceduralSuitability
}) => {
  if (!proceduralSuitability) return null;

  const procedures = Object.entries(proceduralSuitability).filter(([_, data]) => data);

  if (procedures.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 print:border-gray-300">
      <h3 className="font-bold text-gray-900 mb-3 text-sm">Procedural Suitability Assessment</h3>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        {procedures.map(([key, data]) => (
          <div
            key={key}
            className={cn(
              'p-3 rounded-lg border-2 transition-all',
              getSuitabilityColor(data.score)
            )}
          >
            <div className="flex items-center gap-2 mb-2">
              {getSuitabilityIcon(data.score)}
              <span className="text-xs font-bold text-gray-900">{procedureLabels[key]}</span>
            </div>
            <div className="text-xs text-gray-600 mb-1">{data.assessment}</div>
            {data.contraindications.length > 0 && (
              <div className="text-xs text-scoring-poor mt-1">
                ⚠ {data.contraindications.length} contraindication{data.contraindications.length > 1 ? 's' : ''}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
