import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle, MapPin, Clock, Pill, Shield, Heart, Target } from 'lucide-react';

interface PrescreeningReviewProps {
  open: boolean;
  onClose: () => void;
  summary: Record<string, unknown> | null;
  patientName: string;
}

export function PrescreeningReview({ open, onClose, summary, patientName }: PrescreeningReviewProps) {
  if (!summary) return null;

  const urgencyColors: Record<string, string> = {
    low: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
    moderate: 'bg-scoring-average/10 text-scoring-average border-scoring-average/30',
    high: 'bg-scoring-poor/10 text-scoring-poor border-scoring-poor/30',
    urgent: 'bg-scoring-critical/10 text-scoring-critical border-scoring-critical/30',
  };

  const urgency = (summary.urgency_level as string) || 'moderate';

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Pre-Screening Summary — {patientName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Urgency + Chief Complaint */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={urgencyColors[urgency]}>
              {urgency.charAt(0).toUpperCase() + urgency.slice(1)} Urgency
            </Badge>
            {summary.severity && (
              <Badge variant="outline">Severity: {String(summary.severity)}/10</Badge>
            )}
          </div>

          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Chief Complaint</div>
                  <div className="text-sm">{String(summary.chief_complaint || 'Not specified')}</div>
                </div>
              </div>

              {summary.areas_affected && (
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Areas Affected</div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(summary.areas_affected as string[]).map((area, i) => (
                        <Badge key={i} variant="secondary" className="text-xs">{area}</Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {summary.duration && (
                <div className="flex items-start gap-2">
                  <Clock className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Duration</div>
                    <div className="text-sm">{String(summary.duration)}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Medical Info */}
          <Card>
            <CardContent className="p-4 space-y-3">
              {summary.current_medications && (summary.current_medications as string[]).length > 0 && (
                <div className="flex items-start gap-2">
                  <Pill className="h-4 w-4 text-category-medicine mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Current Medications</div>
                    <div className="text-sm">{(summary.current_medications as string[]).join(', ')}</div>
                  </div>
                </div>
              )}

              {summary.allergies && (summary.allergies as string[]).length > 0 && (
                <div className="flex items-start gap-2">
                  <Shield className="h-4 w-4 text-scoring-poor mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Allergies</div>
                    <div className="text-sm text-scoring-poor">{(summary.allergies as string[]).join(', ')}</div>
                  </div>
                </div>
              )}

              {summary.medical_history && (summary.medical_history as string[]).length > 0 && (
                <div className="flex items-start gap-2">
                  <Heart className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Medical History</div>
                    <div className="text-sm">{(summary.medical_history as string[]).join(', ')}</div>
                  </div>
                </div>
              )}

              {summary.expectations && (
                <div className="flex items-start gap-2">
                  <Target className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Patient Expectations</div>
                    <div className="text-sm">{String(summary.expectations)}</div>
                  </div>
                </div>
              )}

              {summary.previous_treatments && (summary.previous_treatments as string[]).length > 0 && (
                <div className="flex items-start gap-2">
                  <Pill className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-muted-foreground font-medium">Previous Treatments</div>
                    <div className="text-sm">{(summary.previous_treatments as string[]).join(', ')}</div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
}
