import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { CheckCircle, Loader2 } from 'lucide-react';

interface TreatmentApprovalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove: (notes: string) => Promise<void>;
  treatmentSuggestion: any;
}

export const TreatmentApprovalDialog: React.FC<TreatmentApprovalDialogProps> = ({
  open,
  onOpenChange,
  onApprove,
  treatmentSuggestion
}) => {
  const [notes, setNotes] = useState('');
  const [isApproving, setIsApproving] = useState(false);

  const handleApprove = async () => {
    setIsApproving(true);
    try {
      await onApprove(notes);
      onOpenChange(false);
      setNotes('');
    } catch (error) {
      console.error('Error approving treatment:', error);
    } finally {
      setIsApproving(false);
    }
  };

  const recommendations = treatmentSuggestion?.suggested_treatments?.aiRecommendations;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle className="w-5 h-5 text-green-600" />
            Approve Treatment Plan
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Treatment Summary */}
          <div className="bg-green-50 p-4 rounded-lg border border-green-200">
            <h3 className="font-medium text-green-800 mb-2">Treatment Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="font-medium text-green-700">Severity:</span>
                <div className="text-green-600">{recommendations?.severity || 'Not specified'}</div>
              </div>
              <div>
                <span className="font-medium text-green-700">Urgency:</span>
                <div className="text-green-600">{recommendations?.urgency || 'Not specified'}</div>
              </div>
              <div>
                <span className="font-medium text-green-700">Duration:</span>
                <div className="text-green-600">{recommendations?.estimatedDuration || 'Not specified'}</div>
              </div>
            </div>
          </div>

          {/* Quick Overview */}
          {recommendations && (
            <div className="space-y-4">
              {recommendations.treatmentPlan?.immediateActions && (
                <div>
                  <h4 className="font-medium text-gray-800 mb-2">Immediate Actions</h4>
                  <ul className="text-sm text-gray-600 list-disc list-inside space-y-1">
                    {recommendations.treatmentPlan.immediateActions.map((action: string, idx: number) => (
                      <li key={idx}>{action}</li>
                    ))}
                  </ul>
                </div>
              )}

              {recommendations.treatmentPlan?.medications && recommendations.treatmentPlan.medications.length > 0 && (
                <div>
                  <h4 className="font-medium text-gray-800 mb-2">Medications ({recommendations.treatmentPlan.medications.length})</h4>
                  <div className="space-y-2">
                    {recommendations.treatmentPlan.medications.slice(0, 3).map((med: any, idx: number) => (
                      <div key={idx} className="text-sm bg-gray-50 p-2 rounded">
                        <span className="font-medium">{med.name}</span> - {med.dosage} • {med.frequency}
                      </div>
                    ))}
                    {recommendations.treatmentPlan.medications.length > 3 && (
                      <div className="text-sm text-gray-500">+ {recommendations.treatmentPlan.medications.length - 3} more medications</div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Doctor Notes */}
          <div className="space-y-2">
            <Label htmlFor="approval-notes">Doctor Notes & Comments</Label>
            <Textarea
              id="approval-notes"
              placeholder="Add your professional notes, observations, or additional instructions for this approved treatment plan..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
              className="resize-none"
            />
          </div>

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
            <p className="text-sm text-blue-800">
              <strong>Note:</strong> By approving this treatment plan, you confirm that you have reviewed all recommendations 
              and they are appropriate for this patient's condition. The approved plan will be activated immediately.
            </p>
          </div>
        </div>

        <DialogFooter className="flex gap-3">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isApproving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleApprove}
            disabled={isApproving}
            className="bg-green-600 hover:bg-green-700"
          >
            {isApproving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Approving...
              </>
            ) : (
              <>
                <CheckCircle className="w-4 h-4 mr-2" />
                Approve Treatment Plan
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};