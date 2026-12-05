import React from 'react';
import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ClinicalSeverityScoringProps {
  gagsScore?: number; // 0-44
  igaScore?: number; // 0-4
  clinicalSeverity?: 'Clear' | 'Almost Clear' | 'Mild' | 'Moderate' | 'Severe' | 'Very Severe';
  fitzpatrickType?: string;
}

export const ClinicalSeverityScoring: React.FC<ClinicalSeverityScoringProps> = ({
  gagsScore,
  igaScore,
  clinicalSeverity,
  fitzpatrickType
}) => {
  if (!gagsScore && !igaScore && !clinicalSeverity) return null;

  const getGAGSInterpretation = (score: number) => {
    if (score === 0) return { label: 'Clear', color: 'bg-green-100 text-green-800 print:bg-gray-100 print:text-gray-900' };
    if (score <= 18) return { label: 'Mild Acne', color: 'bg-yellow-100 text-yellow-800 print:bg-gray-100 print:text-gray-900' };
    if (score <= 30) return { label: 'Moderate Acne', color: 'bg-orange-100 text-orange-800 print:bg-gray-100 print:text-gray-900' };
    if (score <= 38) return { label: 'Severe Acne', color: 'bg-red-100 text-red-800 print:bg-gray-100 print:text-gray-900' };
    return { label: 'Very Severe Acne', color: 'bg-red-200 text-red-900 print:bg-gray-100 print:text-gray-900' };
  };

  const getIGAInterpretation = (score: number) => {
    const labels = ['Clear', 'Almost Clear', 'Mild', 'Moderate', 'Severe'];
    return labels[score] || 'Unknown';
  };

  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'Clear':
      case 'Almost Clear':
        return 'text-green-600 print:text-gray-900';
      case 'Mild':
        return 'text-yellow-600 print:text-gray-900';
      case 'Moderate':
        return 'text-orange-600 print:text-gray-900';
      case 'Severe':
      case 'Very Severe':
        return 'text-red-600 print:text-gray-900';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5 print:border-gray-300">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center flex-shrink-0 print:bg-gray-200">
          <BarChart3 className="w-6 h-6 text-indigo-600 print:text-gray-700" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Clinical Severity Indices</h2>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* GAGS Score */}
            {gagsScore !== undefined && (
              <div className="bg-gray-50 rounded-lg p-3 print:bg-white print:border print:border-gray-200">
                <div className="text-xs text-gray-500 mb-1">GAGS Score</div>
                <div className="text-2xl font-bold text-gray-900 mb-2">{gagsScore}/44</div>
                <span className={cn(
                  'text-xs px-2 py-1 rounded-full font-bold',
                  getGAGSInterpretation(gagsScore).color
                )}>
                  {getGAGSInterpretation(gagsScore).label}
                </span>
              </div>
            )}

            {/* IGA Score */}
            {igaScore !== undefined && (
              <div className="bg-gray-50 rounded-lg p-3 print:bg-white print:border print:border-gray-200">
                <div className="text-xs text-gray-500 mb-1">IGA Score</div>
                <div className="text-2xl font-bold text-gray-900 mb-2">Grade {igaScore}</div>
                <span className="text-xs text-gray-600 font-bold">
                  {getIGAInterpretation(igaScore)}
                </span>
              </div>
            )}

            {/* Clinical Severity */}
            {clinicalSeverity && (
              <div className="bg-gray-50 rounded-lg p-3 print:bg-white print:border print:border-gray-200">
                <div className="text-xs text-gray-500 mb-1">Overall Classification</div>
                <div className={cn(
                  'text-xl font-bold',
                  getSeverityColor(clinicalSeverity)
                )}>
                  {clinicalSeverity}
                </div>
              </div>
            )}

            {/* Fitzpatrick Type */}
            {fitzpatrickType && (
              <div className="bg-gray-50 rounded-lg p-3 print:bg-white print:border print:border-gray-200">
                <div className="text-xs text-gray-500 mb-1">Fitzpatrick Skin Type</div>
                <div className="text-2xl font-bold text-gray-900">{fitzpatrickType}</div>
              </div>
            )}
          </div>

          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs print:bg-gray-50 print:border-gray-300">
            <div className="font-bold text-blue-900 mb-1 print:text-gray-900">Standardized Assessment</div>
            <div className="text-blue-800 print:text-gray-700">
              Severity scoring based on validated dermatology assessment tools (GAGS: Global Acne Grading System, IGA: Investigator Global Assessment)
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
