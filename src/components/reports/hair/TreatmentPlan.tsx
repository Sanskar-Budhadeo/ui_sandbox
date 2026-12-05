import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Target, Pill, AlertTriangle, Stethoscope } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSearchParams } from "react-router-dom";

interface TreatmentPlanProps {
  analysis: any;
}

export const TreatmentPlan: React.FC<TreatmentPlanProps> = ({ analysis }) => {
  const [searchParams] = useSearchParams();
  const [prescribedMedications, setPrescribedMedications] = useState<any[]>([]);
  const sessionId = searchParams.get('sessionId');
  const patientId = searchParams.get('patientId');
  
  const overallAnalysis = analysis?.overall_analysis || {};
  const recommendations = overallAnalysis?.recommendations || analysis?.recommended_treatments || [];

  // Fetch prescribed medications
  useEffect(() => {
    const fetchPrescribedMedications = async () => {
      if (!sessionId || !patientId) return;
      
      try {
        const { data: treatmentSuggestions } = await supabase
          .from('treatment_suggestions')
          .select('suggested_treatments')
          .eq('session_id', sessionId)
          .eq('patient_id', patientId)
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(1);

        if (treatmentSuggestions && treatmentSuggestions.length > 0) {
          const suggestedTreatments = treatmentSuggestions[0]?.suggested_treatments as any;
          const medications = suggestedTreatments?.medications || [];
          setPrescribedMedications(medications);
        }
      } catch (error) {
        console.error('Error fetching prescribed medications:', error);
      }
    };

    fetchPrescribedMedications();
  }, [sessionId, patientId]);

  const formatDosage = (dosage: any) => {
    if (!dosage) return '-';
    if (typeof dosage === 'number') return `${dosage} mL`;
    return String(dosage);
  };

  // Categorize recommendations
  const categorizeRecommendations = () => {
    const categories = {
      immediate: [] as string[],
      professional: [] as string[]
    };

    recommendations.forEach((rec: any) => {
      const recText = typeof rec === 'string' ? rec : rec.description || rec.recommendation || '';
      const priority = typeof rec === 'object' ? rec.priority : 'medium';
      
      if (recText.toLowerCase().includes('doctor') || 
          recText.toLowerCase().includes('dermatologist') || 
          recText.toLowerCase().includes('consultation')) {
        categories.professional.push(recText);
      } else if (priority === 'high' || recText.toLowerCase().includes('immediate')) {
        categories.immediate.push(recText);
      }
    });

    return categories;
  };

  const categorizedRecs = categorizeRecommendations();

  // Timeline steps
  const timelineSteps = [
    {
      period: "Week 1-2",
      phase: "Immediate Care",
      color: "bg-scoring-poor",
      actions: ["Start gentle cleansing routine", "Discontinue harsh treatments", "Begin protective measures"]
    },
    {
      period: "Month 1-3",
      phase: "Active Treatment",
      color: "bg-scoring-average",
      actions: ["Implement treatment regimen", "Monitor progress closely", "Adjust routine as needed"]
    },
    {
      period: "Month 3-6",
      phase: "Maintenance",
      color: "bg-scoring-good",
      actions: ["Evaluate treatment response", "Establish long-term routine", "Schedule follow-up assessment"]
    },
    {
      period: "Follow-up",
      phase: "Assessment",
      color: "bg-primary",
      actions: ["Comprehensive re-evaluation", "Treatment optimization", "Long-term care planning"]
    }
  ];

  return (
    <div className="space-y-6">
      {/* Priority Actions */}
      {(categorizedRecs.immediate.length > 0 || categorizedRecs.professional.length > 0) && (
        <Card className="border border-border shadow-sm">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-xl font-bold flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-scoring-poor" />
              <span>Priority Actions</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {categorizedRecs.immediate.length > 0 && (
              <div className="p-4 bg-scoring-poor/10 border border-scoring-poor/20 rounded-lg">
                <div className="flex items-center space-x-2 mb-3">
                  <Clock className="w-4 h-4 text-scoring-poor" />
                  <h4 className="font-semibold text-scoring-poor text-sm">Immediate Actions Required</h4>
                  <Badge variant="destructive" className="text-xs">High Priority</Badge>
                </div>
                <ul className="space-y-2">
                  {categorizedRecs.immediate.map((action, index) => (
                    <li key={index} className="flex items-start space-x-2 text-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-scoring-poor mt-2 flex-shrink-0" />
                      <span>{action}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {categorizedRecs.professional.length > 0 && (
              <div className="p-4 bg-scoring-average/10 border border-scoring-average/20 rounded-lg">
                <div className="flex items-center space-x-2 mb-3">
                  <Stethoscope className="w-4 h-4 text-scoring-average" />
                  <h4 className="font-semibold text-scoring-average text-sm">Professional Consultation</h4>
                </div>
                <ul className="space-y-2">
                  {categorizedRecs.professional.map((consultation, index) => (
                    <li key={index} className="flex items-start space-x-2 text-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-scoring-average mt-2 flex-shrink-0" />
                      <span>{consultation}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Prescribed Medications */}
      {prescribedMedications.length > 0 && (
        <Card className="border border-border shadow-sm">
          <CardHeader className="border-b border-border">
            <CardTitle className="text-xl font-bold flex items-center space-x-2">
              <Pill className="w-5 h-5 text-primary" />
              <span>Prescribed Medications</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            {prescribedMedications.map((medication: any, index: number) => (
              <div key={index} className="p-4 bg-background/50 border border-border/50 rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-base">{medication.name || 'Prescribed Medication'}</h4>
                  <Badge variant="outline" className="text-xs">
                    {medication.type || 'Topical'}
                  </Badge>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-3">
                  <div>
                    <span className="font-semibold text-muted-foreground">Dosage:</span>
                    <p className="text-foreground">{formatDosage(medication.dosage)}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-muted-foreground">Frequency:</span>
                    <p className="text-foreground">{medication.frequency || 'As directed'}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-muted-foreground">Duration:</span>
                    <p className="text-foreground">{medication.duration || 'As needed'}</p>
                  </div>
                </div>

                {medication.instructions && (
                  <div className="mt-3 pt-3 border-t border-border/50">
                    <span className="font-semibold text-muted-foreground text-sm">Instructions:</span>
                    <p className="text-sm text-foreground mt-1">{medication.instructions}</p>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Treatment Timeline - Horizontal Stepper */}
      <Card className="border border-border shadow-sm">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-xl font-bold flex items-center space-x-2">
            <Target className="w-5 h-5 text-primary" />
            <span>Treatment Timeline</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="relative">
            {/* Timeline connector */}
            <div className="absolute top-8 left-0 right-0 h-0.5 bg-border hidden md:block" style={{ zIndex: 0 }} />
            
            {/* Timeline steps */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative" style={{ zIndex: 1 }}>
              {timelineSteps.map((step, index) => (
                <div key={index} className="text-center">
                  <div className="flex flex-col items-center mb-4">
                    <div className={`w-16 h-16 rounded-full ${step.color} flex items-center justify-center mb-2 shadow-sm`}>
                      <span className="text-white font-bold text-sm">{index + 1}</span>
                    </div>
                    <h4 className="font-semibold text-sm text-foreground">{step.period}</h4>
                    <p className="text-xs text-muted-foreground">{step.phase}</p>
                  </div>
                  <ul className="space-y-1 text-left">
                    {step.actions.map((action, actionIndex) => (
                      <li key={actionIndex} className="text-xs text-muted-foreground">
                        • {action}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Daily Care Routine */}
      <Card className="border border-border shadow-sm">
        <CardHeader className="border-b border-border">
          <CardTitle className="text-xl font-bold">Daily Care Routine</CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h5 className="font-semibold text-sm mb-3 text-foreground">Morning Routine</h5>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">1.</span>
                  <span>Gentle scalp massage to stimulate circulation</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">2.</span>
                  <span>Apply leave-in treatment if recommended</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">3.</span>
                  <span>Use wide-tooth comb on damp hair</span>
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-semibold text-sm mb-3 text-foreground">Evening Routine</h5>
              <ul className="space-y-2 text-sm">
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">1.</span>
                  <span>Cleanse with recommended shampoo</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">2.</span>
                  <span>Apply therapeutic treatments</span>
                </li>
                <li className="flex items-start space-x-2">
                  <span className="font-semibold text-primary">3.</span>
                  <span>Gentle towel drying, avoid heat</span>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
