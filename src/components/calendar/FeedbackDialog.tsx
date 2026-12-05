import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Star, ThumbsUp, ThumbsDown, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';
import { SchedulerAppointment } from './types';

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointment: SchedulerAppointment | null;
  feedbackType: 'invoice' | 'group_bill' | 'service';
  invoiceId?: string;
  groupInvoiceId?: string;
  onSuccess: () => void;
}

const LIKED_ASPECTS = [
  'Staff friendliness',
  'Service quality',
  'Cleanliness',
  'Wait time',
  'Value for money',
  'Ambiance',
  'Professionalism',
  'Communication',
];

const DISLIKED_ASPECTS = [
  'Long wait',
  'Service quality',
  'Staff attitude',
  'Cleanliness',
  'Pricing',
  'Communication',
  'Booking process',
  'Follow-up',
];

export const FeedbackDialog: React.FC<FeedbackDialogProps> = ({
  open,
  onOpenChange,
  appointment,
  feedbackType,
  invoiceId,
  groupInvoiceId,
  onSuccess,
}) => {
  const [rating, setRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [likedAspects, setLikedAspects] = useState<string[]>([]);
  const [dislikedAspects, setDislikedAspects] = useState<string[]>([]);
  const [comments, setComments] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const toggleLiked = (aspect: string) => {
    setLikedAspects(prev =>
      prev.includes(aspect)
        ? prev.filter(a => a !== aspect)
        : [...prev, aspect]
    );
  };

  const toggleDisliked = (aspect: string) => {
    setDislikedAspects(prev =>
      prev.includes(aspect)
        ? prev.filter(a => a !== aspect)
        : [...prev, aspect]
    );
  };

  const handleSubmit = async () => {
    if (!appointment || rating === 0) {
      toast.error('Please provide a rating');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.from('appointment_feedback').insert({
        appointment_id: appointment.id,
        patient_id: appointment.patientId,
        invoice_id: invoiceId || null,
        group_invoice_id: groupInvoiceId || null,
        feedback_type: feedbackType,
        rating,
        liked_aspects: likedAspects.length > 0 ? likedAspects : null,
        disliked_aspects: dislikedAspects.length > 0 ? dislikedAspects : null,
        comments: comments || null,
      });

      if (error) throw error;

      toast.success('Feedback submitted successfully');
      onOpenChange(false);
      onSuccess();
      
      // Reset form
      setRating(0);
      setLikedAspects([]);
      setDislikedAspects([]);
      setComments('');
    } catch (error) {
      console.error('Error submitting feedback:', error);
      toast.error('Failed to submit feedback');
    } finally {
      setLoading(false);
    }
  };

  if (!appointment) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-primary" />
            Guest Feedback
          </DialogTitle>
          <DialogDescription>
            Record feedback from {appointment.patientName} about their experience.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Star Rating */}
          <div className="space-y-2">
            <Label>Overall Rating *</Label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoveredRating(star)}
                  onMouseLeave={() => setHoveredRating(0)}
                  className="p-1 transition-transform hover:scale-110"
                >
                  <Star
                    className={cn(
                      'h-8 w-8 transition-colors',
                      (hoveredRating || rating) >= star
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-300'
                    )}
                  />
                </button>
              ))}
              {rating > 0 && (
                <span className="ml-2 text-sm text-muted-foreground">
                  {rating === 1 && 'Poor'}
                  {rating === 2 && 'Fair'}
                  {rating === 3 && 'Good'}
                  {rating === 4 && 'Very Good'}
                  {rating === 5 && 'Excellent'}
                </span>
              )}
            </div>
          </div>

          {/* Liked Aspects */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <ThumbsUp className="h-4 w-4 text-green-600" />
              What did the guest like?
            </Label>
            <div className="flex flex-wrap gap-2">
              {LIKED_ASPECTS.map((aspect) => (
                <Badge
                  key={aspect}
                  variant={likedAspects.includes(aspect) ? 'default' : 'outline'}
                  className={cn(
                    'cursor-pointer transition-colors',
                    likedAspects.includes(aspect) 
                      ? 'bg-green-600 hover:bg-green-700' 
                      : 'hover:bg-green-50'
                  )}
                  onClick={() => toggleLiked(aspect)}
                >
                  {aspect}
                </Badge>
              ))}
            </div>
          </div>

          {/* Disliked Aspects */}
          <div className="space-y-2">
            <Label className="flex items-center gap-2">
              <ThumbsDown className="h-4 w-4 text-red-600" />
              What could be improved?
            </Label>
            <div className="flex flex-wrap gap-2">
              {DISLIKED_ASPECTS.map((aspect) => (
                <Badge
                  key={aspect}
                  variant={dislikedAspects.includes(aspect) ? 'default' : 'outline'}
                  className={cn(
                    'cursor-pointer transition-colors',
                    dislikedAspects.includes(aspect) 
                      ? 'bg-red-600 hover:bg-red-700' 
                      : 'hover:bg-red-50'
                  )}
                  onClick={() => toggleDisliked(aspect)}
                >
                  {aspect}
                </Badge>
              ))}
            </div>
          </div>

          {/* Comments */}
          <div className="space-y-2">
            <Label htmlFor="feedback-comments">Additional Comments</Label>
            <Textarea
              id="feedback-comments"
              placeholder="Enter any additional feedback from the guest..."
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={rating === 0 || loading}>
            {loading ? 'Submitting...' : 'Submit Feedback'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
