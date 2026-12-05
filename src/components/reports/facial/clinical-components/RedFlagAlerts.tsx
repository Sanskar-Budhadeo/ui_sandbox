import React from 'react';
import { AlertTriangle, AlertOctagon, Shield, Ban } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RedFlagAlertsProps {
  redFlagIndicators?: {
    urgent_alerts: Array<{
      severity: 'critical' | 'urgent' | 'moderate';
      finding: string;
      action_required: string;
      timeframe: string;
    }>;
    malignancy_risk?: {
      score: number;
      suspicious_lesions: string[];
      abcde_criteria?: string[];
    };
    infection_risk?: {
      score: number;
      indicators: string[];
    };
    contraindications?: string[];
  };
}

export const RedFlagAlerts: React.FC<RedFlagAlertsProps> = ({ redFlagIndicators }) => {
  if (!redFlagIndicators || (
    (!redFlagIndicators.urgent_alerts || redFlagIndicators.urgent_alerts.length === 0) &&
    !redFlagIndicators.malignancy_risk &&
    !redFlagIndicators.infection_risk &&
    (!redFlagIndicators.contraindications || redFlagIndicators.contraindications.length === 0)
  )) {
    return null;
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case 'critical':
        return <AlertOctagon className="w-5 h-5 text-red-600 print:text-gray-900" />;
      case 'urgent':
        return <AlertTriangle className="w-5 h-5 text-orange-600 print:text-gray-900" />;
      case 'moderate':
        return <AlertTriangle className="w-5 h-5 text-yellow-600 print:text-gray-900" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-gray-600" />;
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-50 border-red-300 print:bg-gray-50 print:border-gray-300';
      case 'urgent':
        return 'bg-orange-50 border-orange-300 print:bg-gray-50 print:border-gray-300';
      case 'moderate':
        return 'bg-yellow-50 border-yellow-300 print:bg-gray-50 print:border-gray-300';
      default:
        return 'bg-gray-50 border-gray-300';
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-600 text-white print:bg-gray-900 print:text-white';
      case 'urgent':
        return 'bg-orange-600 text-white print:bg-gray-700 print:text-white';
      case 'moderate':
        return 'bg-yellow-600 text-white print:bg-gray-500 print:text-white';
      default:
        return 'bg-gray-600 text-white';
    }
  };

  const getRiskColor = (score: number) => {
    if (score >= 70) return 'text-red-600 print:text-gray-900';
    if (score >= 40) return 'text-orange-600 print:text-gray-900';
    return 'text-yellow-600 print:text-gray-900';
  };

  return (
    <section className="bg-red-50 rounded-xl border-2 border-red-300 p-5 print:bg-gray-50 print:border-gray-400">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-red-600 rounded-xl flex items-center justify-center flex-shrink-0 print:bg-gray-900">
          <Shield className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <h2 className="text-lg font-bold text-red-900 mb-4 print:text-gray-900">🚨 CLINICAL ALERTS & RED FLAGS</h2>
          
          {/* Urgent Alerts */}
          {redFlagIndicators.urgent_alerts && redFlagIndicators.urgent_alerts.length > 0 && (
            <div className="space-y-3 mb-4">
              {redFlagIndicators.urgent_alerts.map((alert, index) => (
                <div
                  key={index}
                  className={cn(
                    'p-4 border-2 rounded-lg',
                    getSeverityColor(alert.severity)
                  )}
                >
                  <div className="flex items-start gap-3">
                    {getSeverityIcon(alert.severity)}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={cn(
                          'text-xs px-2 py-1 rounded font-bold uppercase',
                          getSeverityBadge(alert.severity)
                        )}>
                          {alert.severity}
                        </span>
                        <span className="text-xs text-gray-600 print:text-gray-700">
                          Action Required: {alert.timeframe}
                        </span>
                      </div>
                      <div className="font-bold text-gray-900 mb-1">{alert.finding}</div>
                      <div className="text-sm text-gray-700 bg-white/50 p-2 rounded print:bg-white print:border print:border-gray-200">
                        → {alert.action_required}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Risk Assessments Grid */}
          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* Malignancy Risk */}
            {redFlagIndicators.malignancy_risk && (
              <div className="bg-white border border-red-200 rounded-lg p-4 print:border-gray-300">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-bold text-gray-900">Malignancy Risk</div>
                  <div className={cn(
                    'text-2xl font-bold',
                    getRiskColor(redFlagIndicators.malignancy_risk.score)
                  )}>
                    {redFlagIndicators.malignancy_risk.score}%
                  </div>
                </div>
                {redFlagIndicators.malignancy_risk.suspicious_lesions.length > 0 && (
                  <div className="mb-2">
                    <div className="text-xs font-bold text-gray-700 mb-1">Suspicious Lesions:</div>
                    <ul className="space-y-1">
                      {redFlagIndicators.malignancy_risk.suspicious_lesions.map((lesion, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="text-red-600 print:text-gray-900">•</span>
                          <span>{lesion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {redFlagIndicators.malignancy_risk.abcde_criteria && redFlagIndicators.malignancy_risk.abcde_criteria.length > 0 && (
                  <div className="p-2 bg-red-50 rounded text-xs print:bg-gray-100">
                    <strong>ABCDE Criteria:</strong> {redFlagIndicators.malignancy_risk.abcde_criteria.join(', ')}
                  </div>
                )}
              </div>
            )}

            {/* Infection Risk */}
            {redFlagIndicators.infection_risk && (
              <div className="bg-white border border-red-200 rounded-lg p-4 print:border-gray-300">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-bold text-gray-900">Infection Risk</div>
                  <div className={cn(
                    'text-2xl font-bold',
                    getRiskColor(redFlagIndicators.infection_risk.score)
                  )}>
                    {redFlagIndicators.infection_risk.score}%
                  </div>
                </div>
                {redFlagIndicators.infection_risk.indicators.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-gray-700 mb-1">Risk Indicators:</div>
                    <ul className="space-y-1">
                      {redFlagIndicators.infection_risk.indicators.map((indicator, index) => (
                        <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                          <span className="text-orange-600 print:text-gray-900">•</span>
                          <span>{indicator}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Contraindications */}
          {redFlagIndicators.contraindications && redFlagIndicators.contraindications.length > 0 && (
            <div className="bg-white border border-red-200 rounded-lg p-4 print:border-gray-300">
              <div className="flex items-center gap-2 mb-2">
                <Ban className="w-5 h-5 text-red-600 print:text-gray-700" />
                <div className="font-bold text-gray-900">Contraindications</div>
              </div>
              <ul className="space-y-1">
                {redFlagIndicators.contraindications.map((contraindication, index) => (
                  <li key={index} className="text-sm text-gray-700 flex items-start gap-2">
                    <span className="text-red-600 print:text-gray-900">⊘</span>
                    <span>{contraindication}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
