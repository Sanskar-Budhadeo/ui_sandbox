
import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { ProgressRing } from './progress-ring';
import { Clock, CheckCircle, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TimerStage {
  id: string;
  name: string;
  description: string;
  estimatedDuration: number; // in seconds
  color: string;
}

interface EnhancedTimerProps {
  stages: TimerStage[];
  currentStage: string;
  elapsedTime: number;
  totalEstimatedTime?: number;
  status: 'running' | 'completed' | 'error';
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showStageDetails?: boolean;
}

export const EnhancedTimer: React.FC<EnhancedTimerProps> = ({
  stages,
  currentStage,
  elapsedTime,
  totalEstimatedTime,
  status = 'running',
  className,
  size = 'md',
  showStageDetails = true
}) => {
  const [displayTime, setDisplayTime] = useState(elapsedTime);
  
  useEffect(() => {
    setDisplayTime(elapsedTime);
  }, [elapsedTime]);

  const currentStageIndex = stages.findIndex(stage => stage.id === currentStage);
  const currentStageData = stages[currentStageIndex];
  
  // Calculate progress
  const stageProgress = currentStageData ? 
    Math.min((elapsedTime / currentStageData.estimatedDuration) * 100, 100) : 0;
  
  const overallProgress = totalEstimatedTime ? 
    Math.min((elapsedTime / totalEstimatedTime) * 100, 100) : 
    ((currentStageIndex + (stageProgress / 100)) / stages.length) * 100;

  // Calculate estimated time remaining
  const estimatedRemaining = totalEstimatedTime ? 
    Math.max(totalEstimatedTime - elapsedTime, 0) : 
    currentStageData ? Math.max(currentStageData.estimatedDuration - elapsedTime, 0) : 0;

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const sizeClasses = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-lg'
  };

  const progressSize = {
    sm: 'sm' as const,
    md: 'md' as const,
    lg: 'lg' as const
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      default:
        return <Clock className="h-4 w-4 text-blue-600" />;
    }
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Main Timer Display */}
      <div className="flex items-center justify-center">
        <div className="relative">
          <ProgressRing
            value={overallProgress}
            size={progressSize[size]}
            variant="scoring"
            showValue={false}
            className="relative"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className={cn('font-bold text-foreground', sizeClasses[size])}>
              {formatTime(displayTime)}
            </div>
            {estimatedRemaining > 0 && (
              <div className="text-xs text-muted-foreground">
                ~{formatTime(estimatedRemaining)} left
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Status and Current Stage */}
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          {getStatusIcon()}
          <span className={cn('font-medium', sizeClasses[size])}>
            {status === 'completed' ? 'Analysis Complete' :
             status === 'error' ? 'Analysis Error' :
             currentStageData?.name || 'Processing...'}
          </span>
        </div>
        
        {currentStageData && showStageDetails && status === 'running' && (
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">
            {currentStageData.description}
          </p>
        )}
      </div>

      {/* Stage Progress Indicators */}
      {showStageDetails && (
        <div className="space-y-2">
          {stages.map((stage, index) => {
            const isCompleted = index < currentStageIndex;
            const isCurrent = index === currentStageIndex;
            const isPending = index > currentStageIndex;

            return (
              <motion.div
                key={stage.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className={cn(
                  'flex items-center gap-3 p-2 rounded-lg transition-all',
                  isCurrent && 'bg-blue-50 border border-blue-200',
                  isCompleted && 'bg-green-50 border border-green-200'
                )}
              >
                <div className={cn(
                  'w-2 h-2 rounded-full flex-shrink-0',
                  isCompleted && 'bg-green-500',
                  isCurrent && 'bg-blue-500 animate-pulse',
                  isPending && 'bg-gray-300'
                )} />
                
                <div className="flex-1 min-w-0">
                  <div className={cn(
                    'text-sm font-medium truncate',
                    isCompleted && 'text-green-700',
                    isCurrent && 'text-blue-700',
                    isPending && 'text-gray-500'
                  )}>
                    {stage.name}
                  </div>
                  
                  {isCurrent && (
                    <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                      <motion.div
                        className="bg-blue-500 h-1 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${stageProgress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  )}
                </div>

                {isCompleted && (
                  <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                )}
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Default stages for different analysis types
export const DEFAULT_ANALYSIS_STAGES = {
  medicine: [
    {
      id: 'image-processing',
      name: 'Image Processing',
      description: 'Analyzing uploaded image quality and extracting text',
      estimatedDuration: 15,
      color: '#3b82f6'
    },
    {
      id: 'text-recognition',
      name: 'Text Recognition',
      description: 'Reading medicine labels and identifying key information',
      estimatedDuration: 20,
      color: '#8b5cf6'
    },
    {
      id: 'database-lookup',
      name: 'Database Lookup',
      description: 'Searching medical databases for drug information',
      estimatedDuration: 25,
      color: '#10b981'
    },
    {
      id: 'safety-analysis',
      name: 'Safety Analysis',
      description: 'Analyzing ingredients and potential interactions',
      estimatedDuration: 30,
      color: '#f59e0b'
    },
    {
      id: 'report-generation',
      name: 'Report Generation',
      description: 'Compiling comprehensive analysis report',
      estimatedDuration: 10,
      color: '#ef4444'
    }
  ],
  skin: [
    {
      id: 'image-analysis',
      name: 'Image Analysis',
      description: 'Processing skin image and detecting key features',
      estimatedDuration: 20,
      color: '#10b981'
    },
    {
      id: 'skin-detection',
      name: 'Skin Detection',
      description: 'Identifying skin type and condition markers',
      estimatedDuration: 25,
      color: '#3b82f6'
    },
    {
      id: 'condition-analysis',
      name: 'Condition Analysis',
      description: 'Analyzing skin health and potential concerns',
      estimatedDuration: 30,
      color: '#8b5cf6'
    },
    {
      id: 'recommendations',
      name: 'Recommendations',
      description: 'Generating personalized skincare advice',
      estimatedDuration: 15,
      color: '#f59e0b'
    }
  ],
  cosmetic: [
    {
      id: 'product-recognition',
      name: 'Product Recognition',
      description: 'Identifying cosmetic product and ingredients',
      estimatedDuration: 18,
      color: '#3b82f6'
    },
    {
      id: 'ingredient-analysis',
      name: 'Ingredient Analysis',
      description: 'Analyzing cosmetic ingredients and their effects',
      estimatedDuration: 25,
      color: '#8b5cf6'
    },
    {
      id: 'compatibility-check',
      name: 'Compatibility Check',
      description: 'Checking skin compatibility and potential reactions',
      estimatedDuration: 20,
      color: '#10b981'
    },
    {
      id: 'personalization',
      name: 'Personalization',
      description: 'Creating personalized usage recommendations',
      estimatedDuration: 17,
      color: '#f59e0b'
    }
  ],
  hair: [
    {
      id: 'hair-analysis',
      name: 'Hair Analysis',
      description: 'Analyzing hair structure and condition',
      estimatedDuration: 22,
      color: '#f59e0b'
    },
    {
      id: 'scalp-assessment',
      name: 'Scalp Assessment',
      description: 'Evaluating scalp health and condition',
      estimatedDuration: 20,
      color: '#10b981'
    },
    {
      id: 'damage-detection',
      name: 'Damage Detection',
      description: 'Identifying hair damage and problem areas',
      estimatedDuration: 25,
      color: '#ef4444'
    },
    {
      id: 'treatment-plan',
      name: 'Treatment Plan',
      description: 'Creating customized hair care recommendations',
      estimatedDuration: 18,
      color: '#8b5cf6'
    }
  ]
};
