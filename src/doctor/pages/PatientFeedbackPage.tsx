import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Star, CheckCircle, ExternalLink, Loader2, ThumbsUp, MessageSquare } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function PatientFeedbackPage() {
  const [searchParams] = useSearchParams();
  const appointmentId = searchParams.get('appointment');
  const clinicId = searchParams.get('clinic');
  const doctorId = searchParams.get('doctor');
  const feedbackSource = searchParams.get('source') || 'direct';

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [clinicInfo, setClinicInfo] = useState<any>(null);
  const [doctorInfo, setDoctorInfo] = useState<any>(null);
  const [googlePlaceId, setGooglePlaceId] = useState<string | null>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [answers, setAnswers] = useState<Record<string, any>>({});

  const [feedback, setFeedback] = useState({
    rating: 0,
    experience_rating: 0,
    wait_time_rating: 0,
    staff_rating: 0,
    comment: '',
    would_recommend: true,
  });

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId, doctorId]);

  const fetchData = async () => {
    try {
      if (clinicId) {
        const { data: clinic } = await supabase
          .from('clinics')
          .select('clinic_name, settings')
          .eq('id', clinicId)
          .single();
        setClinicInfo(clinic);
        // Extract Google Place ID from clinic settings if available
        if (clinic?.settings && typeof clinic.settings === 'object') {
          setGooglePlaceId((clinic.settings as any)?.google_place_id || null);
        }
      }

      if (doctorId) {
        const { data: doctor } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', doctorId)
          .single();
        setDoctorInfo(doctor);
      }
      if (clinicId) {
        const { data: qs } = await supabase
          .from('feedback_questions' as any)
          .select('*')
          .eq('clinic_id', clinicId)
          .eq('is_active', true)
          .order('sequence', { ascending: true });
        setQuestions((qs as any[]) || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (feedback.rating === 0) {
      toast.error('Please provide an overall rating');
      return;
    }
    // Validate required dynamic questions
    for (const q of questions) {
      if (q.is_required) {
        const v = answers[q.id];
        const empty = v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
        if (empty) {
          toast.error(`Please answer: ${q.question_text}`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      const responses = questions.map((q) => ({
        question_id: q.id,
        question_text_snapshot: q.question_text,
        type: q.question_type,
        value: answers[q.id] ?? null,
      }));
      const { error } = await supabase
        .from('patient_feedback' as any)
        .insert({
          clinic_id: clinicId,
          doctor_id: doctorId,
          appointment_id: appointmentId,
          overall_rating: feedback.rating,
          experience_rating: feedback.experience_rating || null,
          wait_time_rating: feedback.wait_time_rating || null,
          staff_rating: feedback.staff_rating || null,
          comment: feedback.comment || null,
          would_recommend: feedback.would_recommend,
          feedback_source: feedbackSource,
          responses,
        });

      if (error) throw error;

      setSubmitted(true);
      toast.success('Thank you for your feedback!');
    } catch (error) {
      console.error('Feedback error:', error);
      toast.error('Failed to submit feedback');
    } finally {
      setSubmitting(false);
    }
  };

  const StarRating = ({ 
    value, 
    onChange, 
    size = 'lg' 
  }: { 
    value: number; 
    onChange: (val: number) => void;
    size?: 'sm' | 'lg';
  }) => (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          onClick={() => onChange(star)}
          className="focus:outline-none transition-transform hover:scale-110"
        >
          <Star
            className={cn(
              size === 'lg' ? 'h-10 w-10' : 'h-6 w-6',
              star <= value 
                ? 'fill-scoring-average text-scoring-average' 
                : 'text-muted-foreground/30'
            )}
          />
        </button>
      ))}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Show Google Reviews redirect for high ratings
  if (submitted && feedback.rating >= 4 && googlePlaceId) {
    const googleReviewUrl = `https://search.google.com/local/writereview?placeid=${googlePlaceId}`;
    
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-scoring-excellent/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <ThumbsUp className="h-8 w-8 text-scoring-excellent" />
            </div>
            <h2 className="text-2xl font-semibold mb-2">Thank You!</h2>
            <p className="text-muted-foreground mb-6">
              We're thrilled you had a great experience! Would you mind sharing your feedback on Google? It helps others find us.
            </p>
            <Button 
              size="lg" 
              className="w-full mb-3"
              onClick={() => window.open(googleReviewUrl, '_blank')}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Leave a Google Review
            </Button>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setSubmitted(false)}
            >
              Maybe later
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <div className="w-16 h-16 bg-scoring-excellent/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="h-8 w-8 text-scoring-excellent" />
            </div>
            <h2 className="text-2xl font-semibold mb-2">Thank You!</h2>
            <p className="text-muted-foreground">
              Your feedback helps us improve our services.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-b from-background to-muted/30 py-6 px-4">
      <div className="max-w-lg mx-auto">
        <div className="text-center mb-8">
          <h1 className="sr-only">
            {clinicInfo?.clinic_name || 'Clinic'} Feedback
          </h1>
          {doctorInfo && (
            <p className="text-muted-foreground">
              Your visit with Dr. {doctorInfo.full_name}
            </p>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5" />
              Rate Your Experience
            </CardTitle>
            <CardDescription>
              Your feedback helps us improve
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Overall Rating */}
            <div className="text-center space-y-3">
              <Label className="text-base font-medium">Overall Experience *</Label>
              <StarRating 
                value={feedback.rating} 
                onChange={(val) => setFeedback({ ...feedback, rating: val })} 
              />
              <p className="text-sm text-muted-foreground">
                {feedback.rating === 5 && 'Excellent!'}
                {feedback.rating === 4 && 'Very Good'}
                {feedback.rating === 3 && 'Good'}
                {feedback.rating === 2 && 'Fair'}
                {feedback.rating === 1 && 'Poor'}
              </p>
            </div>

            {/* Detailed Ratings */}
            <div className="grid gap-4 pt-4 border-t">
              <div className="flex items-center justify-between">
                <Label>Wait Time</Label>
                <StarRating 
                  value={feedback.wait_time_rating} 
                  onChange={(val) => setFeedback({ ...feedback, wait_time_rating: val })}
                  size="sm"
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Staff Behavior</Label>
                <StarRating 
                  value={feedback.staff_rating} 
                  onChange={(val) => setFeedback({ ...feedback, staff_rating: val })}
                  size="sm"
                />
              </div>
              <div className="flex items-center justify-between">
                <Label>Doctor Consultation</Label>
                <StarRating 
                  value={feedback.experience_rating} 
                  onChange={(val) => setFeedback({ ...feedback, experience_rating: val })}
                  size="sm"
                />
              </div>
            </div>

            {/* Would Recommend */}
            <div className="pt-4 border-t">
              <Label className="mb-3 block">Would you recommend us?</Label>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant={feedback.would_recommend ? 'default' : 'outline'}
                  onClick={() => setFeedback({ ...feedback, would_recommend: true })}
                  className="flex-1"
                >
                  <ThumbsUp className="mr-2 h-4 w-4" />
                  Yes
                </Button>
                <Button
                  type="button"
                  variant={!feedback.would_recommend ? 'default' : 'outline'}
                  onClick={() => setFeedback({ ...feedback, would_recommend: false })}
                  className="flex-1"
                >
                  No
                </Button>
              </div>
            </div>

            {/* Comments */}
            <div className="space-y-2">
              <Label>Additional Comments (Optional)</Label>
              <Textarea
                value={feedback.comment}
                onChange={(e) => setFeedback({ ...feedback, comment: e.target.value })}
                placeholder="Tell us more about your experience..."
                rows={4}
              />
            </div>

            {/* Dynamic clinic questions */}
            {questions.length > 0 && (
              <div className="pt-4 border-t space-y-5">
                {questions.map((q, idx) => {
                  const v = answers[q.id];
                  const set = (val: any) => setAnswers({ ...answers, [q.id]: val });
                  return (
                    <div key={q.id} className="space-y-2">
                      <Label className="text-sm">
                        {idx + 1}. {q.question_text}
                        {q.is_required && <span className="text-scoring-poor"> *</span>}
                      </Label>
                      {q.question_type === 'rating' && (
                        <StarRating value={v || 0} onChange={set} size="sm" />
                      )}
                      {q.question_type === 'nps' && (
                        <div className="flex gap-1 flex-wrap">
                          {Array.from({ length: 11 }, (_, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => set(i)}
                              className={cn(
                                'h-8 w-8 border rounded text-xs font-medium transition-colors',
                                v === i ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-muted'
                              )}
                            >{i}</button>
                          ))}
                        </div>
                      )}
                      {q.question_type === 'yes_no' && (
                        <div className="flex gap-2">
                          <Button type="button" size="sm" variant={v === true ? 'default' : 'outline'} onClick={() => set(true)}>Yes</Button>
                          <Button type="button" size="sm" variant={v === false ? 'default' : 'outline'} onClick={() => set(false)}>No</Button>
                        </div>
                      )}
                      {q.question_type === 'single_choice' && (
                        <div className="flex flex-wrap gap-2">
                          {(q.options || []).map((o: string, i: number) => (
                            <Button
                              key={i} type="button" size="sm"
                              variant={v === o ? 'default' : 'outline'}
                              onClick={() => set(o)}
                            >{o}</Button>
                          ))}
                        </div>
                      )}
                      {q.question_type === 'multi_choice' && (
                        <div className="flex flex-wrap gap-2">
                          {(q.options || []).map((o: string, i: number) => {
                            const arr: string[] = Array.isArray(v) ? v : [];
                            const on = arr.includes(o);
                            return (
                              <Button
                                key={i} type="button" size="sm"
                                variant={on ? 'default' : 'outline'}
                                onClick={() => set(on ? arr.filter(x => x !== o) : [...arr, o])}
                              >{o}</Button>
                            );
                          })}
                        </div>
                      )}
                      {q.question_type === 'text' && (
                        <Textarea value={v || ''} onChange={(e) => set(e.target.value)} rows={3} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Submit */}
            <Button 
              onClick={handleSubmit} 
              className="w-full" 
              size="lg"
              disabled={submitting || feedback.rating === 0}
            >
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Feedback'
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
