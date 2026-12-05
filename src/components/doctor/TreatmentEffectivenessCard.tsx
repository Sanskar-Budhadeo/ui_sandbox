import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, AlertCircle, Settings, User, Stethoscope } from 'lucide-react';

interface TreatmentStep {
  step_name: string;
  effect_size: number;
  confidence: number;
  notes: string;
  adverse_effects_signals: string[];
  recommended_adjustments: string[];
}

interface TreatmentEffectivenessData {
  plan_steps: TreatmentStep[];
  patient_summary: string;
  doctor_notes: string;
}

interface TreatmentEffectivenessCardProps {
  treatmentEffectiveness: TreatmentEffectivenessData;
}

const getEffectSizeColor = (effectSize: number) => {
  if (effectSize >= 5) return 'bg-scoring-excellent text-white';
  if (effectSize >= 2) return 'bg-scoring-good text-white';
  if (effectSize >= -1) return 'bg-scoring-average text-white';
  if (effectSize >= -5) return 'bg-scoring-poor text-white';
  return 'bg-scoring-critical text-white';
};

const getEffectSizeLabel = (effectSize: number) => {
  if (effectSize >= 5) return 'Excellent';
  if (effectSize >= 2) return 'Good';
  if (effectSize >= -1) return 'Stable';
  if (effectSize >= -5) return 'Poor';
  return 'Critical';
};

const getConfidenceColor = (confidence: number) => {
  if (confidence >= 8) return 'text-scoring-excellent';
  if (confidence >= 6) return 'text-scoring-good';
  if (confidence >= 4) return 'text-scoring-average';
  return 'text-scoring-poor';
};

export const TreatmentEffectivenessCard: React.FC<TreatmentEffectivenessCardProps> = ({
  treatmentEffectiveness
}) => {
  const { plan_steps, patient_summary, doctor_notes } = treatmentEffectiveness;

  return (
    <div className="space-y-6">
      {/* Patient Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-5 w-5" />
            Patient Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-neutral-700">{patient_summary}</p>
        </CardContent>
      </Card>

      {/* Treatment Steps */}
      {plan_steps && plan_steps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Treatment Step Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {plan_steps.map((step, index) => (
                <div key={index} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-medium">{step.step_name}</h4>
                    <div className="flex items-center gap-2">
                      <Badge className={getEffectSizeColor(step.effect_size)}>
                        {getEffectSizeLabel(step.effect_size)} ({step.effect_size > 0 ? '+' : ''}{step.effect_size})
                      </Badge>
                      <Badge variant="outline" className={getConfidenceColor(step.confidence)}>
                        {step.confidence}/10 confidence
                      </Badge>
                    </div>
                  </div>
                  
                  <p className="text-sm text-neutral-600 mb-3">{step.notes}</p>
                  
                  {step.adverse_effects_signals && step.adverse_effects_signals.length > 0 && (
                    <div className="mb-3">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertCircle className="h-4 w-4 text-scoring-poor" />
                        <span className="text-sm font-medium text-scoring-poor">Adverse Effects Signals</span>
                      </div>
                      <ul className="text-sm text-neutral-600 ml-6">
                        {step.adverse_effects_signals.map((signal, idx) => (
                          <li key={idx} className="list-disc">{signal}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {step.recommended_adjustments && step.recommended_adjustments.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle className="h-4 w-4 text-scoring-good" />
                        <span className="text-sm font-medium text-scoring-good">Recommended Adjustments</span>
                      </div>
                      <ul className="text-sm text-neutral-600 ml-6">
                        {step.recommended_adjustments.map((adjustment, idx) => (
                          <li key={idx} className="list-disc">{adjustment}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Doctor Notes */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5" />
            Clinical Notes
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-neutral-700 whitespace-pre-wrap">{doctor_notes}</p>
        </CardContent>
      </Card>
    </div>
  );
};