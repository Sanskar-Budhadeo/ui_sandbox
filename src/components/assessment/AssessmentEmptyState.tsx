import React from 'react';
import { motion } from 'framer-motion';
import { Camera, Sparkles, TrendingUp } from 'lucide-react';
import { EnhancedCard, EnhancedCardContent, EnhancedCardHeader, EnhancedCardTitle, EnhancedCardDescription } from '@/components/ui/enhanced-card';
import { EnhancedButton } from '@/components/ui/enhanced-button';
import { cn } from '@/lib/utils';

interface AssessmentEmptyStateProps {
  category: 'skin' | 'hair';
  onStartAssessment: () => void;
  isLoading?: boolean;
}

export const AssessmentEmptyState: React.FC<AssessmentEmptyStateProps> = ({
  category,
  onStartAssessment,
  isLoading = false,
}) => {
  const config = {
    skin: {
      title: 'Start Your Skin Assessment',
      description: 'Get AI-powered insights about your skin type, tone, sensitivity, and concerns',
      benefits: [
        'Identify your exact skin type',
        'Detect sensitivity levels',
        'Discover personalized concerns',
        'Track changes over time',
      ],
    },
    hair: {
      title: 'Start Your Hair Assessment',
      description: 'Discover your hair type, density, porosity, and scalp condition with AI analysis',
      benefits: [
        'Determine your hair type',
        'Assess hair density',
        'Check porosity levels',
        'Monitor scalp health',
      ],
    },
  };

  const currentConfig = config[category];

  return (
    <EnhancedCard variant="elevated" className="overflow-hidden">
      <div className={cn(
        "h-2 w-full",
        `bg-gradient-to-r from-category-${category} to-category-${category}/50`
      )} />
      
      <EnhancedCardHeader className="text-center space-y-4 pt-8">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 15 }}
          className={cn(
            "mx-auto w-24 h-24 rounded-2xl flex items-center justify-center",
            `bg-category-${category}-light`
          )}
        >
          <Camera className={cn("h-12 w-12", `text-category-${category}`)} />
        </motion.div>
        
        <div className="space-y-2">
          <EnhancedCardTitle className="text-heading-xl">
            {currentConfig.title}
          </EnhancedCardTitle>
          <EnhancedCardDescription className="text-body-md max-w-md mx-auto">
            {currentConfig.description}
          </EnhancedCardDescription>
        </div>
      </EnhancedCardHeader>

      <EnhancedCardContent className="space-y-6 pb-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {currentConfig.benefits.map((benefit, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 + 0.2 }}
              className="flex items-center gap-3 p-3 rounded-lg bg-muted/50"
            >
              <div className={cn(
                "p-1.5 rounded-md",
                `bg-category-${category}-light`
              )}>
                <Sparkles className={cn("h-4 w-4", `text-category-${category}`)} />
              </div>
              <span className="text-body-sm font-medium">{benefit}</span>
            </motion.div>
          ))}
        </div>

        <div className={cn(
          "p-4 rounded-lg border-2 border-dashed",
          `border-category-${category}/30 bg-category-${category}-light/30`
        )}>
          <div className="flex items-start gap-3">
            <TrendingUp className={cn("h-5 w-5 mt-0.5", `text-category-${category}`)} />
            <div className="space-y-1">
              <p className="text-sm font-medium">Track Your Progress</p>
              <p className="text-xs text-muted-foreground">
                Retake assessments regularly to monitor improvements and adjust your routine
              </p>
            </div>
          </div>
        </div>

        <EnhancedButton
          onClick={onStartAssessment}
          disabled={isLoading}
          size="lg"
          className="w-full"
        >
          <Camera className="h-5 w-5 mr-2" />
          Start AI Assessment
        </EnhancedButton>
      </EnhancedCardContent>
    </EnhancedCard>
  );
};
