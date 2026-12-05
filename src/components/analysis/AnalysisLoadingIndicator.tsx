import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface AnalysisStage {
  id: string;
  label: string;
  status: 'pending' | 'active' | 'complete' | 'error';
  duration: number; // estimated seconds
  substages?: string[];
}

interface AnalysisLoadingIndicatorProps {
  isVisible: boolean;
  analysisType: 'comprehensive_facial' | 'comprehensive_hair' | 'targeted_skin';
  totalImages?: number;
  onCancel?: () => void;
  category: 'skin' | 'hair';
}

const STAGE_CONFIGS = {
  comprehensive_facial: [
    { id: 'upload', label: 'Uploading Images', duration: 3, substages: ['Forehead', 'Cheeks', 'Nose', 'Chin'] },
    { id: 'forehead', label: 'Analyzing Forehead', duration: 4 },
    { id: 'cheeks', label: 'Analyzing Cheeks', duration: 5 },
    { id: 'nose', label: 'Analyzing Nose & Chin', duration: 4 },
    { id: 'synthesis', label: 'Generating Report', duration: 3 }
  ],
  comprehensive_hair: [
    { id: 'upload', label: 'Uploading Images', duration: 4 },
    { id: 'region1', label: 'Analyzing Frontal & Crown', duration: 6 },
    { id: 'region2', label: 'Analyzing Sides & Back', duration: 6 },
    { id: 'macro', label: 'Analyzing Close-up', duration: 4 },
    { id: 'synthesis', label: 'Generating Report', duration: 4 }
  ],
  targeted_skin: [
    { id: 'upload', label: 'Uploading Image', duration: 2 },
    { id: 'analysis', label: 'AI Analysis', duration: 5 },
    { id: 'report', label: 'Generating Report', duration: 2 }
  ]
};

export const AnalysisLoadingIndicator: React.FC<AnalysisLoadingIndicatorProps> = ({
  isVisible,
  analysisType,
  totalImages,
  onCancel,
  category
}) => {
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [currentSubstage, setCurrentSubstage] = useState<string | null>(null);

  const stages: AnalysisStage[] = STAGE_CONFIGS[analysisType].map((stage, index) => ({
    ...stage,
    status: index < currentStageIndex ? 'complete' : index === currentStageIndex ? 'active' : 'pending'
  }));

  const totalDuration = stages.reduce((sum, stage) => sum + stage.duration, 0);
  const progressPercent = Math.min(95, (elapsedTime / totalDuration) * 100);
  const estimatedTimeRemaining = Math.max(0, totalDuration - elapsedTime);

  useEffect(() => {
    if (!isVisible) {
      setCurrentStageIndex(0);
      setElapsedTime(0);
      setCurrentSubstage(null);
      return;
    }

    const interval = setInterval(() => {
      setElapsedTime(prev => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [isVisible]);

  useEffect(() => {
    if (!isVisible) return;

    let cumulativeDuration = 0;
    for (let i = 0; i < stages.length; i++) {
      cumulativeDuration += stages[i].duration;
      if (elapsedTime < cumulativeDuration) {
        setCurrentStageIndex(i);
        
        // Handle substages for upload stage
        if (stages[i].substages && totalImages) {
          const stageElapsed = elapsedTime - (cumulativeDuration - stages[i].duration);
          const substageIndex = Math.floor((stageElapsed / stages[i].duration) * stages[i].substages.length);
          if (substageIndex < stages[i].substages.length) {
            setCurrentSubstage(stages[i].substages[substageIndex]);
          }
        } else {
          setCurrentSubstage(null);
        }
        
        break;
      }
    }
  }, [elapsedTime, isVisible, totalImages]);

  if (!isVisible) return null;

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-modal flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className={cn(
          "bg-card border rounded-lg shadow-xl max-w-md w-full p-6",
          category === 'skin' ? "border-category-skin" : "border-category-hair"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-semibold">Analyzing {category === 'skin' ? 'Skin' : 'Hair'}</h3>
          {onCancel && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onCancel}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Progress Bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-muted-foreground">Overall Progress</span>
            <span className="text-sm font-medium">{Math.round(progressPercent)}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.5 }}
              className={cn(
                "h-full rounded-full",
                category === 'skin' ? "bg-category-skin" : "bg-category-hair"
              )}
            />
          </div>
        </div>

        {/* Stages List */}
        <div className="space-y-3 mb-6">
          {stages.map((stage, index) => (
            <div key={stage.id} className="flex items-start gap-3">
              <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                stage.status === 'complete' && "bg-green-500 text-white",
                stage.status === 'active' && (category === 'skin' ? "bg-category-skin text-white" : "bg-category-hair text-white"),
                stage.status === 'pending' && "bg-muted text-muted-foreground",
                stage.status === 'error' && "bg-destructive text-white"
              )}>
                {stage.status === 'complete' && <Check className="h-3 w-3" />}
                {stage.status === 'active' && <Loader2 className="h-3 w-3 animate-spin" />}
                {stage.status === 'pending' && <span className="text-xs">{index + 1}</span>}
                {stage.status === 'error' && <X className="h-3 w-3" />}
              </div>
              
              <div className="flex-1 min-w-0">
                <p className={cn(
                  "text-sm font-medium",
                  stage.status === 'active' && "text-foreground",
                  stage.status === 'complete' && "text-muted-foreground",
                  stage.status === 'pending' && "text-muted-foreground"
                )}>
                  {stage.label}
                </p>
                {stage.status === 'active' && currentSubstage && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Processing: {currentSubstage}
                  </p>
                )}
              </div>

              {stage.status === 'active' && (
                <span className="text-xs text-muted-foreground flex-shrink-0">
                  ~{stage.duration}s
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Time Remaining */}
        <div className="flex items-center justify-between text-sm pt-4 border-t">
          <span className="text-muted-foreground">Estimated time remaining</span>
          <span className="font-medium">
            {estimatedTimeRemaining > 60 
              ? `${Math.ceil(estimatedTimeRemaining / 60)} min`
              : `${estimatedTimeRemaining} sec`
            }
          </span>
        </div>

        {/* Pulsing Indicator */}
        <div className="flex items-center justify-center gap-1 mt-4">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              className={cn(
                "w-2 h-2 rounded-full",
                category === 'skin' ? "bg-category-skin" : "bg-category-hair"
              )}
              animate={{
                opacity: [0.3, 1, 0.3],
                scale: [0.8, 1, 0.8]
              }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                delay: i * 0.2
              }}
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
};
