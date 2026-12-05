import React from 'react';
import { Calendar, Clock, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FollowUpPlanSectionProps {
  followUpPlan?: {
    immediate_followup?: {
      needed: boolean;
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    short_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    medium_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    long_term_maintenance?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
  };
}

export const FollowUpPlanSection: React.FC<FollowUpPlanSectionProps> = ({ followUpPlan }) => {
  if (!followUpPlan) return null;

  const followUps = [
    { key: 'immediate', label: 'Immediate', data: followUpPlan.immediate_followup, color: 'red' },
    { key: 'short', label: 'Short-term', data: followUpPlan.short_term_followup, color: 'orange' },
    { key: 'medium', label: 'Medium-term', data: followUpPlan.medium_term_followup, color: 'blue' },
    { key: 'long', label: 'Long-term', data: followUpPlan.long_term_maintenance, color: 'green' }
  ].filter(f => f.data);

  if (followUps.length === 0) return null;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 print:border-gray-300">
      <div className="flex items-center gap-2 mb-3">
        <Calendar className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-gray-900 text-sm">Structured Follow-up Plan</h3>
      </div>

      <div className="space-y-3">
        {followUps.map(({ key, label, data, color }) => (
          <div
            key={key}
            className={cn(
              'border-l-4 pl-3 py-2',
              color === 'red' && 'border-scoring-critical bg-scoring-critical/5',
              color === 'orange' && 'border-scoring-poor bg-scoring-poor/5',
              color === 'blue' && 'border-primary bg-primary/5',
              color === 'green' && 'border-scoring-excellent bg-scoring-excellent/5'
            )}
          >
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-xs font-bold text-gray-900">{label} Follow-up</span>
              {data && 'timing' in data && (
                <span className="text-xs text-gray-600">({data.timing})</span>
              )}
            </div>
            
            {data && 'clinical_focus' in data && (
              <p className="text-xs text-gray-700 mb-2">{data.clinical_focus}</p>
            )}

            {data && 'escalation_triggers' in data && data.escalation_triggers.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-scoring-critical">
                  <AlertTriangle className="w-3 h-3" />
                  <span>Escalation Triggers:</span>
                </div>
                <ul className="ml-5 space-y-0.5">
                  {data.escalation_triggers.map((trigger, idx) => (
                    <li key={idx} className="text-xs text-gray-600 list-disc">{trigger}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
