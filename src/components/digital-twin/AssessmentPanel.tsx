import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  Drawer, DrawerContent, DrawerHeader, DrawerTitle,
} from '@/components/ui/drawer';
import { Loader2, Sparkles, Clock, Maximize2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { type AestheticsAssessment } from '@/hooks/useDigitalTwin';
import { useAssessmentTypes } from '@/hooks/useAssessmentTypes';
import { SymmetryAnalysisCard } from './assessments/SymmetryAnalysisCard';
import { VolumetricAssessmentCard } from './assessments/VolumetricAssessmentCard';
import { InjectableVolumeCard } from './assessments/InjectableVolumeCard';
import { WrinkleDepthCard } from './assessments/WrinkleDepthCard';
import { HairDensityTopographyCard } from './assessments/HairDensityTopographyCard';
import { MultispectralCard } from './assessments/MultispectralCard';
import { GenericAssessmentCard } from './assessments/GenericAssessmentCard';
import { SimulationResultCard } from './assessments/SimulationResultCard';
import { ProcedurePredictionCard } from './assessments/ProcedurePredictionCard';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useMobileDetection } from '@/hooks/useMobileDetection';
import { motion } from 'framer-motion';

interface AssessmentPanelProps {
  patientId: string;
  doctorId: string;
  sessionId?: string;
  modelId?: string;
  modelType: 'face' | 'scalp';
  assessments: AestheticsAssessment[];
  onAssessmentCreated: () => void;
  patientImageUrls: string[];
}

export const AssessmentPanel: React.FC<AssessmentPanelProps> = ({
  patientId, doctorId, sessionId, modelId, modelType,
  assessments, onAssessmentCreated, patientImageUrls,
}) => {
  const [selectedType, setSelectedType] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [dialogAssessment, setDialogAssessment] = useState<AestheticsAssessment | null>(null);
  const { isMobile } = useMobileDetection();

  const { assessmentTypes, isLoading: typesLoading } = useAssessmentTypes();

  const availableTypes = assessmentTypes.filter(t =>
    t.category === modelType || t.category === 'both'
  );

  const handleAnalyze = async () => {
    if (!selectedType) { toast.error('Select an assessment type'); return; }
    if (patientImageUrls.length === 0) { toast.error('No patient images available.'); return; }

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-aesthetics', {
        body: { patientId, doctorId, sessionId, modelId, assessmentType: selectedType, imageUrls: patientImageUrls },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast.success('Assessment completed');
      onAssessmentCreated();
    } catch (err: any) {
      console.error('Assessment error:', err);
      toast.error(err.message || 'Assessment failed');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const isSimulationType = (type: string) =>
    type.startsWith('simulation_') || type === 'treatment_simulation';

  const renderAssessmentCard = (assessment: AestheticsAssessment) => {
    const data = assessment.assessment_data;
    switch (assessment.assessment_type) {
      case 'symmetry': return <SymmetryAnalysisCard data={data as any} />;
      case 'volumetric': return <VolumetricAssessmentCard data={data as any} />;
      case 'wrinkle_depth': return <WrinkleDepthCard data={data as any} />;
      case 'injectable_volume': return <InjectableVolumeCard data={data as any} />;
      case 'procedure_prediction': return <ProcedurePredictionCard data={data as any} />;
      case 'hair_density_topo': return <HairDensityTopographyCard data={data as any} />;
      case 'multispectral': return <MultispectralCard data={data as any} />;
      default:
        if (isSimulationType(assessment.assessment_type)) return <SimulationResultCard data={data as any} />;
        return <GenericAssessmentCard data={data as any} />;
    }
  };

  const getTypeLabel = (type: string) =>
    assessmentTypes.find(t => t.type_key === type)?.label || type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

  const getTypeIcon = (type: string) =>
    assessmentTypes.find(t => t.type_key === type)?.icon || '📋';

  const getScoreColor = (score: number) =>
    score >= 85 ? 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30' :
    score >= 70 ? 'bg-scoring-good/10 text-scoring-good border-scoring-good/30' :
    score >= 50 ? 'bg-scoring-average/10 text-scoring-average border-scoring-average/30' :
    'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30';

  const resultContent = dialogAssessment && (
    <>
      <div className="flex items-center gap-3 p-4 sm:p-6 pb-3 border-b border-border/50">
        <span className="text-2xl">{getTypeIcon(dialogAssessment.assessment_type)}</span>
        <div>
          <h3 className="text-base font-semibold">{getTypeLabel(dialogAssessment.assessment_type)}</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {format(new Date(dialogAssessment.created_at), 'MMMM d, yyyy · HH:mm')}
            {dialogAssessment.overall_score != null && (
              <Badge variant="outline" className={cn("ml-2 text-xs border", getScoreColor(dialogAssessment.overall_score))}>
                Score: {dialogAssessment.overall_score}%
              </Badge>
            )}
          </p>
        </div>
      </div>
      <ScrollArea className="max-h-[calc(90vh-120px)]">
        <div className="p-4 sm:p-6">{renderAssessmentCard(dialogAssessment)}</div>
      </ScrollArea>
    </>
  );

  return (
    <div className="space-y-4">
      {/* Assessment Type Cards */}
      <Card variant="minimal">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI Assessment
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Visual card grid for type selection */}
          <div className={cn("grid gap-2", isMobile ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
            {typesLoading ? (
              <div className="col-span-full text-center py-4">
                <Loader2 className="h-4 w-4 animate-spin mx-auto text-muted-foreground" />
              </div>
            ) : (
              availableTypes.map((t, i) => (
                <motion.button
                  key={t.type_key}
                  onClick={() => setSelectedType(t.type_key)}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all text-center",
                    selectedType === t.type_key
                      ? "border-primary bg-primary/5 shadow-sm"
                      : "border-border/50 hover:border-border hover:bg-accent/30"
                  )}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                >
                  <span className="text-lg">{t.icon}</span>
                  <span className="text-xs font-medium leading-tight">{t.label}</span>
                </motion.button>
              ))
            )}
          </div>

          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              {patientImageUrls.length} image{patientImageUrls.length !== 1 ? 's' : ''} available
            </Badge>
          </div>

          <Button onClick={handleAnalyze} disabled={isAnalyzing || !selectedType || patientImageUrls.length === 0} className="w-full" size="sm">
            {isAnalyzing ? (
              <><Loader2 className="h-4 w-4 mr-1 animate-spin" /> Analyzing...</>
            ) : (
              <><Sparkles className="h-4 w-4 mr-1" /> Run Assessment</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Assessment History */}
      {assessments.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-1">
            Results ({assessments.length})
          </p>
          <div className="space-y-1.5">
            {assessments.map((assessment, i) => (
              <motion.button
                key={assessment.id}
                onClick={() => setDialogAssessment(assessment)}
                className="w-full flex items-center justify-between p-2.5 rounded-lg border border-border/50 hover:bg-accent/30 hover:shadow-sm hover:border-border transition-all text-left group"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base">{getTypeIcon(assessment.assessment_type)}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{getTypeLabel(assessment.assessment_type)}</p>
                    <p className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="h-2.5 w-2.5" />
                      {format(new Date(assessment.created_at), 'MMM d, HH:mm')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {assessment.overall_score != null && (
                    <Badge variant="outline" className={cn("text-xs border", getScoreColor(assessment.overall_score))}>
                      {assessment.overall_score}%
                    </Badge>
                  )}
                  <Maximize2 className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Mobile: Drawer. Desktop: Dialog */}
      {isMobile ? (
        <Drawer open={!!dialogAssessment} onOpenChange={(open) => !open && setDialogAssessment(null)}>
          <DrawerContent className="max-h-[90vh]">
            {resultContent}
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={!!dialogAssessment} onOpenChange={(open) => !open && setDialogAssessment(null)}>
          <DialogContent className="max-w-4xl max-h-[90vh] p-0 overflow-hidden">
            {dialogAssessment && (
              <>
                <DialogHeader className="p-6 pb-3 border-b border-border/50">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{getTypeIcon(dialogAssessment.assessment_type)}</span>
                    <div>
                      <DialogTitle className="text-base">
                        {getTypeLabel(dialogAssessment.assessment_type)}
                      </DialogTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {format(new Date(dialogAssessment.created_at), 'MMMM d, yyyy · HH:mm')}
                        {dialogAssessment.overall_score != null && (
                          <Badge variant="outline" className={cn("ml-2 text-xs border", getScoreColor(dialogAssessment.overall_score))}>
                            Score: {dialogAssessment.overall_score}%
                          </Badge>
                        )}
                      </p>
                    </div>
                  </div>
                </DialogHeader>
                <ScrollArea className="max-h-[calc(90vh-100px)]">
                  <div className="p-6">{renderAssessmentCard(dialogAssessment)}</div>
                </ScrollArea>
              </>
            )}
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
