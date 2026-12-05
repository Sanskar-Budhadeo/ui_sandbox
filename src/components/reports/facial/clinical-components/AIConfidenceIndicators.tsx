import React from 'react';
import { Brain, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AIConfidenceIndicatorsProps {
  aiConfidenceIndicators?: {
    overall_confidence?: string;
    image_quality_limitations?: string;
    section_confidence?: {
      texture_analysis?: string;
      pigmentation_assessment?: string;
      acne_classification?: string;
      aging_assessment?: string;
      conditions_screening?: string;
    };
  };
}

const getConfidenceColor = (confidence: string) => {
  const lower = confidence.toLowerCase();
  if (lower.includes('high')) return 'text-scoring-excellent bg-scoring-excellent/10 border-scoring-excellent';
  if (lower.includes('moderate')) return 'text-scoring-average bg-scoring-average/10 border-scoring-average';
  return 'text-scoring-poor bg-scoring-poor/10 border-scoring-poor';
};

export const AIConfidenceIndicators: React.FC<AIConfidenceIndicatorsProps> = ({
  aiConfidenceIndicators
}) => {
  if (!aiConfidenceIndicators) return null;

  const { overall_confidence, image_quality_limitations, section_confidence } = aiConfidenceIndicators;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 print:border-gray-300">
      <div className="flex items-center gap-2 mb-3">
        <Brain className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-gray-900 text-sm">AI Analysis Confidence</h3>
      </div>

      {overall_confidence && (
        <div className={cn(
          'inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold mb-3 border',
          getConfidenceColor(overall_confidence)
        )}>
          Overall: {overall_confidence}
        </div>
      )}

      {image_quality_limitations && (
        <div className="flex items-start gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg mb-3 print:bg-gray-50 print:border-gray-300">
          <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
          <p className="text-xs text-amber-800 print:text-gray-700">{image_quality_limitations}</p>
        </div>
      )}

      {section_confidence && Object.keys(section_confidence).length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-gray-700 mb-2">Section-Specific Confidence</div>
          {Object.entries(section_confidence).map(([key, value]) => (
            <div key={key} className="flex items-center justify-between text-xs">
              <span className="text-gray-600 capitalize">{key.replace(/_/g, ' ')}</span>
              <span className={cn(
                'font-semibold px-2 py-0.5 rounded',
                getConfidenceColor(value || 'low')
              )}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
