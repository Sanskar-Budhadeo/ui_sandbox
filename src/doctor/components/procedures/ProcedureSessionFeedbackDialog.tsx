import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Star, ThumbsUp, ThumbsDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';

interface ProcedureSessionFeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionId: string;
  patientId: string;
  bookingId: string;
}

export const ProcedureSessionFeedbackDialog = ({
  open,
  onOpenChange,
  sessionId,
  patientId,
  bookingId,
}: ProcedureSessionFeedbackDialogProps) => {
  const { user } = useDoctorAuth();
  const [satisfactionScore, setSatisfactionScore] = useState<number>(0);
  const [painLevel, setPainLevel] = useState<number>(5);
  const [sideEffects, setSideEffects] = useState('');
  const [comments, setComments] = useState('');
  const [concerns, setConcerns] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!user) return;
    
    if (satisfactionScore === 0) {
      toast.error('Please provide a satisfaction rating');
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.from('procedure_session_feedback').insert({
        session_id: sessionId,
        patient_id: patientId,
        doctor_id: user.id,
        booking_id: bookingId,
        satisfaction_score: satisfactionScore,
        pain_level: painLevel,
        side_effects: sideEffects || null,
        comments: comments || null,
        concerns: concerns || null,
      });

      if (error) throw error;

      toast.success('Feedback submitted successfully');
      onOpenChange(false);
      
      // Reset form
      setSatisfactionScore(0);
      setPainLevel(5);
      setSideEffects('');
      setComments('');
      setConcerns('');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      toast.error('Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Session Feedback</DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Satisfaction Rating */}
          <div className="space-y-2">
            <Label>Overall Satisfaction *</Label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((rating) => (
                <button
                  key={rating}
                  type="button"
                  onClick={() => setSatisfactionScore(rating)}
                  className="transition-all hover:scale-110"
                >
                  <Star
                    className={`h-8 w-8 ${
                      rating <= satisfactionScore
                        ? 'fill-primary text-primary'
                        : 'text-muted-foreground'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              {satisfactionScore === 0 && 'Please rate the session'}
              {satisfactionScore === 1 && 'Very Dissatisfied'}
              {satisfactionScore === 2 && 'Dissatisfied'}
              {satisfactionScore === 3 && 'Neutral'}
              {satisfactionScore === 4 && 'Satisfied'}
              {satisfactionScore === 5 && 'Very Satisfied'}
            </p>
          </div>

          {/* Pain Level */}
          <div className="space-y-2">
            <Label>Pain Level (0 = No Pain, 10 = Severe)</Label>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min="0"
                max="10"
                value={painLevel}
                onChange={(e) => setPainLevel(Number(e.target.value))}
                className="flex-1"
              />
              <div className="w-12 text-center font-semibold text-lg">{painLevel}</div>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>No Pain</span>
              <span>Severe</span>
            </div>
          </div>

          {/* Side Effects */}
          <div className="space-y-2">
            <Label htmlFor="side-effects">Side Effects</Label>
            <Textarea
              id="side-effects"
              placeholder="Any side effects experienced? (e.g., redness, swelling, discomfort)"
              value={sideEffects}
              onChange={(e) => setSideEffects(e.target.value)}
              rows={3}
            />
          </div>

          {/* Comments */}
          <div className="space-y-2">
            <Label htmlFor="comments">General Comments</Label>
            <Textarea
              id="comments"
              placeholder="How did the session go? Any observations?"
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              rows={3}
            />
          </div>

          {/* Concerns */}
          <div className="space-y-2">
            <Label htmlFor="concerns">Concerns or Questions</Label>
            <Textarea
              id="concerns"
              placeholder="Any concerns that need attention?"
              value={concerns}
              onChange={(e) => setConcerns(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
