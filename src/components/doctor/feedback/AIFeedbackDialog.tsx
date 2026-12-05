import { useState, useEffect } from 'react';
import { Star, CheckCircle2, AlertCircle, TrendingUp, Target } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAIFeedback, type AnalysisType, type ExistingFeedback } from '@/hooks/useAIFeedback';
import { cn } from '@/lib/utils';

interface AIFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  analysisType: AnalysisType;
  analysisId: string;
  existingFeedback?: ExistingFeedback | null;
  onFeedbackSubmitted?: () => void;
}

const FEEDBACK_CATEGORIES = [
  { value: 'accuracy', label: 'Accuracy', icon: Target },
  { value: 'completeness', label: 'Completeness', icon: CheckCircle2 },
  { value: 'relevance', label: 'Relevance', icon: TrendingUp },
  { value: 'clinical_value', label: 'Clinical Value', icon: Star },
];

const COMMON_ISSUES = [
  { id: 'incorrect_diagnosis', label: 'Incorrect diagnosis' },
  { id: 'missed_finding', label: 'Missed important finding' },
  { id: 'wrong_severity', label: 'Wrong severity assessment' },
  { id: 'irrelevant_recommendations', label: 'Irrelevant recommendations' },
  { id: 'poor_image_analysis', label: 'Poor image analysis' },
];

export const AIFeedbackDialog = ({
  open,
  onOpenChange,
  analysisType,
  analysisId,
  existingFeedback,
  onFeedbackSubmitted,
}: AIFeedbackDialogProps) => {
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [category, setCategory] = useState<string>('');
  const [feedbackText, setFeedbackText] = useState<string>('');
  const [specificIssues, setSpecificIssues] = useState<Record<string, boolean>>({});
  const [suggestedCorrection, setSuggestedCorrection] = useState<string>('');

  const { submitFeedback, isSubmitting } = useAIFeedback();

  useEffect(() => {
    if (existingFeedback) {
      setRating(existingFeedback.rating);
      setFeedbackText(existingFeedback.text);
      setCategory(existingFeedback.category);
    }
  }, [existingFeedback]);

  const handleSubmit = async () => {
    if (!rating || !category || !feedbackText.trim()) {
      return;
    }

    const result = await submitFeedback({
      analysisType,
      analysisId,
      rating,
      feedbackText,
      category,
      specificIssues,
      suggestedCorrection: suggestedCorrection || undefined,
    });

    if (result.success) {
      onFeedbackSubmitted?.();
      onOpenChange(false);
    }
  };

  const handleIssueToggle = (issueId: string) => {
    setSpecificIssues(prev => ({
      ...prev,
      [issueId]: !prev[issueId]
    }));
  };

  const isFormValid = rating > 0 && category && feedbackText.trim().length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-primary" />
            Provide AI Model Feedback
          </DialogTitle>
          <DialogDescription>
            Help us improve AI analysis quality by sharing your clinical assessment
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Rating */}
          <div className="space-y-2">
            <Label>Overall Quality Rating *</Label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    className={cn(
                      "h-8 w-8 transition-colors",
                      star <= (hoveredRating || rating)
                        ? "fill-primary text-primary"
                        : "text-muted-foreground"
                    )}
                  />
                </button>
              ))}
              {rating > 0 && (
                <span className="ml-2 text-sm text-muted-foreground self-center">
                  {rating === 1 && "Poor"}
                  {rating === 2 && "Fair"}
                  {rating === 3 && "Good"}
                  {rating === 4 && "Very Good"}
                  {rating === 5 && "Excellent"}
                </span>
              )}
            </div>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label>Feedback Category *</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {FEEDBACK_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    <div className="flex items-center gap-2">
                      <cat.icon className="h-4 w-4" />
                      {cat.label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Common Issues */}
          <div className="space-y-2">
            <Label>Specific Issues (optional)</Label>
            <div className="space-y-2">
              {COMMON_ISSUES.map((issue) => (
                <div key={issue.id} className="flex items-center gap-2">
                  <Checkbox
                    id={issue.id}
                    checked={specificIssues[issue.id] || false}
                    onCheckedChange={() => handleIssueToggle(issue.id)}
                  />
                  <Label htmlFor={issue.id} className="cursor-pointer font-normal">
                    {issue.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed Feedback */}
          <div className="space-y-2">
            <Label htmlFor="feedback">Detailed Feedback *</Label>
            <Textarea
              id="feedback"
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Please provide specific details about the AI analysis quality. What was accurate? What needs improvement?"
              className="min-h-[120px]"
              maxLength={2000}
            />
            <p className="text-xs text-muted-foreground">
              {feedbackText.length}/2000 characters
            </p>
          </div>

          {/* Suggested Correction */}
          <div className="space-y-2">
            <Label htmlFor="correction">Suggested Correction (optional)</Label>
            <Textarea
              id="correction"
              value={suggestedCorrection}
              onChange={(e) => setSuggestedCorrection(e.target.value)}
              placeholder="If applicable, provide your clinical assessment or correction"
              className="min-h-[80px]"
              maxLength={1000}
            />
          </div>

          {/* Privacy Notice */}
          <div className="flex gap-2 p-3 bg-muted/50 rounded-lg">
            <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5 flex-shrink-0" />
            <p className="text-xs text-muted-foreground">
              Please do not include any patient identifiable information (PHI) in your feedback.
              This data will be used to improve our AI models.
            </p>
          </div>

          {/* Actions */}
          <div className="flex gap-2 justify-end">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!isFormValid || isSubmitting}
            >
              {isSubmitting ? "Submitting..." : existingFeedback ? "Update Feedback" : "Submit Feedback"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
