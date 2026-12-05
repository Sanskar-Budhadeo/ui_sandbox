import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Star, ExternalLink, Stethoscope, Scissors, Droplet } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import type { FeedbackItem } from '@/hooks/useFeedbackList';

interface AIFeedbackDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  feedback: FeedbackItem | null;
}

const getReportTypeConfig = (type: string) => {
  switch (type) {
    case 'facial':
      return {
        label: 'Facial Analysis',
        icon: Stethoscope,
        className: 'bg-category-medicine-light text-category-medicine border-category-medicine',
        route: 'facial',
      };
    case 'hair':
      return {
        label: 'Hair Analysis',
        icon: Scissors,
        className: 'bg-category-hair-light text-category-hair border-category-hair',
        route: 'hair',
      };
    case 'skin':
      return {
        label: 'Skin Analysis',
        icon: Droplet,
        className: 'bg-category-skin-light text-category-skin border-category-skin',
        route: 'skin',
      };
    default:
      return {
        label: type,
        icon: Stethoscope,
        className: 'bg-muted text-foreground',
        route: type,
      };
  }
};

export const AIFeedbackDetailsDialog = ({
  open,
  onOpenChange,
  feedback,
}: AIFeedbackDetailsDialogProps) => {
  const navigate = useNavigate();

  if (!feedback) return null;

  const reportConfig = getReportTypeConfig(feedback.analysis_type);
  const ReportIcon = reportConfig.icon;

  const handleViewReport = () => {
    navigate(`/doctor/report/${reportConfig.route}/${feedback.analysis_id}?from=feedback`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>AI Feedback Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Patient & Report Info */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Patient</p>
                <p className="font-semibold">{feedback.patient_name}</p>
              </div>
              <Badge variant="outline" className={reportConfig.className}>
                <ReportIcon className="h-3 w-3 mr-1" />
                {reportConfig.label}
              </Badge>
            </div>

            <div>
              <p className="text-sm text-muted-foreground">Submitted</p>
              <p className="text-sm">{format(new Date(feedback.created_at), 'PPp')}</p>
            </div>
          </div>

          {/* Rating */}
          {feedback.rating && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Rating</p>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-5 w-5 ${
                      star <= feedback.rating!
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-gray-300'
                    }`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Category */}
          {feedback.feedback_category && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Category</p>
              <Badge variant="secondary">{feedback.feedback_category}</Badge>
            </div>
          )}

          {/* Specific Issues */}
          {feedback.specific_issues && Array.isArray(feedback.specific_issues) && feedback.specific_issues.length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Specific Issues</p>
              <div className="flex flex-wrap gap-2">
                {feedback.specific_issues.map((issue: string, idx: number) => (
                  <Badge key={idx} variant="outline" className="text-xs">
                    {issue}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Feedback Text */}
          <div>
            <p className="text-sm text-muted-foreground mb-2">Detailed Feedback</p>
            <div className="bg-muted/50 rounded-lg p-4">
              <p className="text-sm whitespace-pre-wrap">{feedback.feedback_text}</p>
            </div>
          </div>

          {/* Suggested Correction */}
          {feedback.suggested_correction && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Suggested Correction</p>
              <div className="bg-muted/50 rounded-lg p-4 border-l-4 border-primary">
                <p className="text-sm whitespace-pre-wrap">{feedback.suggested_correction}</p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <Button onClick={handleViewReport} className="flex-1">
              <ExternalLink className="h-4 w-4 mr-2" />
              View Full Report
            </Button>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
