import React from 'react';
import { Stethoscope, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

interface DifferentialDiagnosisProps {
  differentialDiagnosis?: {
    primary: {
      condition: string;
      confidence: number;
      criteria_met: string[];
      criteria_not_met: string[];
      recommended_tests?: string[];
    };
    secondary?: {
      condition: string;
      confidence: number;
      criteria_met: string[];
    };
    alternative?: {
      condition: string;
      confidence: number;
      criteria_met: string[];
    };
  };
}

export const DifferentialDiagnosisCard: React.FC<DifferentialDiagnosisProps> = ({ differentialDiagnosis }) => {
  if (!differentialDiagnosis) return null;

  const { primary, secondary, alternative } = differentialDiagnosis;

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 70) return 'text-green-600 print:text-gray-900';
    if (confidence >= 50) return 'text-yellow-600 print:text-gray-900';
    return 'text-gray-600';
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5 print:border-gray-300">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-teal-100 rounded-xl flex items-center justify-center flex-shrink-0 print:bg-gray-200">
          <Stethoscope className="w-6 h-6 text-teal-600 print:text-gray-700" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Differential Diagnosis</h2>
          
          {/* Primary Diagnosis */}
          <div className="mb-4 p-4 bg-teal-50 border border-teal-200 rounded-lg print:bg-gray-50 print:border-gray-300">
            <div className="flex items-start justify-between mb-2">
              <div>
                <span className="text-xs font-bold text-teal-900 print:text-gray-900">PRIMARY DIAGNOSIS</span>
                <h3 className="text-lg font-bold text-gray-900 mt-1">{primary.condition}</h3>
              </div>
              <div className={`text-xl font-bold ${getConfidenceColor(primary.confidence)}`}>
                {primary.confidence}%
              </div>
            </div>
            
            <div className="grid md:grid-cols-2 gap-3 mt-3">
              <div>
                <div className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-green-600 print:text-gray-700" />
                  Criteria Met
                </div>
                <ul className="space-y-1">
                  {primary.criteria_met.map((criteria, index) => (
                    <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                      <span className="text-green-600 print:text-gray-900">✓</span>
                      <span>{criteria}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div>
                <div className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1">
                  <XCircle className="w-3 h-3 text-red-600 print:text-gray-700" />
                  Criteria Not Met
                </div>
                <ul className="space-y-1">
                  {primary.criteria_not_met.map((criteria, index) => (
                    <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                      <span className="text-red-600 print:text-gray-900">✗</span>
                      <span>{criteria}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {primary.recommended_tests && primary.recommended_tests.length > 0 && (
              <div className="mt-3 p-3 bg-white border border-teal-300 rounded print:bg-gray-50">
                <div className="text-xs font-bold text-teal-900 mb-1 flex items-center gap-1 print:text-gray-900">
                  <AlertCircle className="w-3 h-3" />
                  Recommended Tests
                </div>
                <div className="text-sm text-gray-700">
                  {primary.recommended_tests.join(', ')}
                </div>
              </div>
            )}
          </div>

          {/* Secondary & Alternative Diagnoses */}
          {(secondary || alternative) && (
            <div className="space-y-2">
              {secondary && (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg print:bg-white">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <span className="text-xs font-bold text-gray-600">SECONDARY</span>
                      <div className="font-bold text-gray-900">{secondary.condition}</div>
                      <div className="text-xs text-gray-600 mt-1">
                        {secondary.criteria_met.join(' • ')}
                      </div>
                    </div>
                    <div className={`text-sm font-bold ${getConfidenceColor(secondary.confidence)}`}>
                      {secondary.confidence}%
                    </div>
                  </div>
                </div>
              )}
              
              {alternative && (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg print:bg-white">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <span className="text-xs font-bold text-gray-600">ALTERNATIVE</span>
                      <div className="font-bold text-gray-900">{alternative.condition}</div>
                      <div className="text-xs text-gray-600 mt-1">
                        {alternative.criteria_met.join(' • ')}
                      </div>
                    </div>
                    <div className={`text-sm font-bold ${getConfidenceColor(alternative.confidence)}`}>
                      {alternative.confidence}%
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
