import { useState, useEffect } from 'react';
import { MessageSquare, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AIFeedbackDialog } from './AIFeedbackDialog';
import { useAIFeedback, type AnalysisType, type ExistingFeedback } from '@/hooks/useAIFeedback';
import { cn } from '@/lib/utils';

interface AIFeedbackButtonProps {
  analysisType: AnalysisType;
  analysisId: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
}

export const AIFeedbackButton = ({
  analysisType,
  analysisId,
  variant = 'outline',
  size = 'default',
  className,
}: AIFeedbackButtonProps) => {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [existingFeedback, setExistingFeedback] = useState<ExistingFeedback | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { fetchExistingFeedback } = useAIFeedback();

  const loadFeedback = async () => {
    setIsLoading(true);
    const feedback = await fetchExistingFeedback(analysisType, analysisId);
    setExistingFeedback(feedback);
    setIsLoading(false);
  };

  useEffect(() => {
    loadFeedback();
  }, [analysisType, analysisId]);

  const hasFeedback = !!existingFeedback;

  const handleFeedbackSubmitted = () => {
    loadFeedback();
  };

  return (
    <>
      <Button
        variant={variant}
        size={size}
        onClick={() => setDialogOpen(true)}
        disabled={isLoading}
        className={cn(
          "!text-black",
          hasFeedback && "border-primary/50",
          className
        )}
      >
        {hasFeedback ? (
          <>
            <CheckCircle2 className="h-4 w-4 mr-2 text-primary" />
            Edit Feedback
          </>
        ) : (
          <>
            <MessageSquare className="h-4 w-4 mr-2" />
            Provide Feedback
          </>
        )}
      </Button>

      <AIFeedbackDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        analysisType={analysisType}
        analysisId={analysisId}
        existingFeedback={existingFeedback}
        onFeedbackSubmitted={handleFeedbackSubmitted}
      />
    </>
  );
};
