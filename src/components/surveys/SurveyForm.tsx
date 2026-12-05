import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Star, CheckCircle, Gift } from 'lucide-react';
import { PatientSurvey } from '@/hooks/usePatientSurveys';
import { SurveyQuestion } from '@/hooks/useSurveyTemplates';
import { cn } from '@/lib/utils';

interface SurveyFormProps {
  survey: PatientSurvey;
  onSubmit: (responses: Record<string, any>, overallRating?: number, npsScore?: number) => Promise<void>;
  onCancel?: () => void;
}

export const SurveyForm = ({ survey, onSubmit, onCancel }: SurveyFormProps) => {
  const questions = (survey.template?.questions || []) as SurveyQuestion[];
  const [currentStep, setCurrentStep] = useState(0);
  const [responses, setResponses] = useState<Record<string, any>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const totalSteps = questions.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const currentQuestion = questions[currentStep];

  const handleResponse = (value: any) => {
    setResponses((prev) => ({
      ...prev,
      [currentQuestion.id]: value,
    }));
  };

  const handleNext = () => {
    if (currentStep < totalSteps - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      // Calculate overall rating from rating-type questions
      const ratingResponses = questions
        .filter((q) => q.type === 'rating')
        .map((q) => responses[q.id])
        .filter((r) => r !== undefined);

      const overallRating = ratingResponses.length > 0
        ? ratingResponses.reduce((a, b) => a + b, 0) / ratingResponses.length
        : undefined;

      // Get NPS score if there's an NPS question
      const npsQuestion = questions.find((q) => q.type === 'nps');
      const npsScore = npsQuestion ? responses[npsQuestion.id] : undefined;

      await onSubmit(responses, overallRating, npsScore);
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  };

  const canProceed = !currentQuestion?.required || responses[currentQuestion?.id] !== undefined;

  if (submitted) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardContent className="pt-8 pb-8 text-center">
          <CheckCircle className="h-16 w-16 text-scoring-excellent mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Thank You!</h2>
          <p className="text-muted-foreground mb-4">
            Your feedback helps us improve our services.
          </p>
          {survey.template?.reward_points ? (
            <div className="flex items-center justify-center gap-2 text-primary">
              <Gift className="h-5 w-5" />
              <span className="font-medium">
                You earned {survey.template.reward_points} loyalty points!
              </span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    );
  }

  if (!currentQuestion) {
    return (
      <Card className="max-w-lg mx-auto">
        <CardContent className="pt-8 text-center text-muted-foreground">
          No questions in this survey.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-lg mx-auto">
      <CardHeader>
        <div className="flex items-center justify-between mb-2">
          <CardTitle className="text-lg">{survey.template?.template_name}</CardTitle>
          <span className="text-sm text-muted-foreground">
            {currentStep + 1} / {totalSteps}
          </span>
        </div>
        <Progress value={progress} className="h-2" />
        <CardDescription className="mt-4 text-lg font-medium text-foreground">
          {currentQuestion.question}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Rating Question */}
        {currentQuestion.type === 'rating' && (
          <div className="flex justify-center gap-2">
            {[1, 2, 3, 4, 5].map((rating) => (
              <button
                key={rating}
                onClick={() => handleResponse(rating)}
                className={cn(
                  'p-2 rounded-lg transition-all',
                  responses[currentQuestion.id] >= rating
                    ? 'text-scoring-average scale-110'
                    : 'text-muted-foreground hover:text-scoring-average/50'
                )}
              >
                <Star
                  className="h-8 w-8"
                  fill={responses[currentQuestion.id] >= rating ? 'currentColor' : 'none'}
                />
              </button>
            ))}
          </div>
        )}

        {/* NPS Question (0-10 scale) */}
        {currentQuestion.type === 'nps' && (
          <div className="space-y-4">
            <div className="flex justify-between gap-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                <button
                  key={score}
                  onClick={() => handleResponse(score)}
                  className={cn(
                    'w-9 h-9 rounded-lg text-sm font-medium transition-all',
                    responses[currentQuestion.id] === score
                      ? score <= 6
                        ? 'bg-scoring-poor text-white'
                        : score <= 8
                        ? 'bg-scoring-average text-white'
                        : 'bg-scoring-excellent text-white'
                      : 'bg-muted hover:bg-muted/80'
                  )}
                >
                  {score}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Not at all likely</span>
              <span>Extremely likely</span>
            </div>
          </div>
        )}

        {/* Text Question */}
        {currentQuestion.type === 'text' && (
          <Textarea
            placeholder="Enter your response..."
            value={responses[currentQuestion.id] || ''}
            onChange={(e) => handleResponse(e.target.value)}
            className="min-h-[120px]"
          />
        )}

        {/* Multiple Choice Question */}
        {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
          <RadioGroup
            value={responses[currentQuestion.id] || ''}
            onValueChange={handleResponse}
            className="space-y-3"
          >
            {currentQuestion.options.map((option, idx) => (
              <div key={idx} className="flex items-center space-x-3">
                <RadioGroupItem value={option} id={`option-${idx}`} />
                <Label htmlFor={`option-${idx}`} className="cursor-pointer">
                  {option}
                </Label>
              </div>
            ))}
          </RadioGroup>
        )}
      </CardContent>

      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={handleBack} disabled={currentStep === 0}>
          Back
        </Button>
        <div className="flex gap-2">
          {onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button onClick={handleNext} disabled={!canProceed || submitting}>
            {currentStep === totalSteps - 1 ? (submitting ? 'Submitting...' : 'Submit') : 'Next'}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
};
