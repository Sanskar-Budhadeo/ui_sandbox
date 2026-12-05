import { patientProfileBase } from '@/lib/patientProfilePath';
import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Star, ThumbsUp, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { cn } from '@/lib/utils';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

export const FeedbackStepModal: React.FC<StepModalProps> = ({ open, onClose, patientId, appointmentId, onCompleted }) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const [overall, setOverall] = useState<number>(0);
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!overall) {
      toast.error('Please select an overall rating');
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('patient_feedback').insert({
      patient_id: patientId,
      appointment_id: appointmentId,
      clinic_id: clinic?.id ?? null,
      overall_rating: overall,
      would_recommend: recommend ?? null,
      comment: comment.trim() || null,
      feedback_source: 'in_clinic_drawer',
      responses: {},
    });
    setSaving(false);
    if (error) {
      toast.error(`Failed: ${error.message}`);
      return;
    }
    toast.success('Feedback recorded');
    onCompleted();
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md z-popup" overlayClassName="z-popup">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="h-4 w-4 text-scoring-good" /> Patient Feedback
          </DialogTitle>
          <DialogDescription>Quick NPS-style capture. Full survey can still be sent via WhatsApp.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-xs mb-1.5 block">Overall rating</Label>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setOverall(n)}
                  className={cn(
                    'h-10 w-10 rounded-md border flex items-center justify-center transition-colors',
                    overall >= n
                      ? 'bg-scoring-good/10 border-scoring-good text-scoring-good'
                      : 'border-border text-muted-foreground hover:bg-muted',
                  )}
                >
                  <Star className={cn('h-5 w-5', overall >= n && 'fill-current')} />
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs mb-1.5 block">Would recommend?</Label>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={recommend === true ? 'default' : 'outline'}
                onClick={() => setRecommend(true)}
                className="gap-1.5"
              >
                <ThumbsUp className="h-3.5 w-3.5" /> Yes
              </Button>
              <Button
                type="button"
                size="sm"
                variant={recommend === false ? 'default' : 'outline'}
                onClick={() => setRecommend(false)}
              >
                No
              </Button>
            </div>
          </div>

          <div>
            <Label className="text-xs mb-1.5 block">Comment (optional)</Label>
            <Textarea
              placeholder="Anything else?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            className="text-xs text-muted-foreground"
            onClick={() => {
              onClose();
              navigate(`${patientProfileBase()}/${patientId}?tab=appointments&appointmentId=${appointmentId}`);
            }}
          >
            <ExternalLink className="h-3 w-3 mr-1" /> Open full page
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Save Feedback
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default FeedbackStepModal;
