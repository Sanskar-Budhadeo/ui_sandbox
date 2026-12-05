import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CheckCircle, XCircle, AlertCircle, Camera, Share2 } from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PatientConsentApprovalDialogProps {
  consent: {
    id: string;
    doctor_id: string;
    consent_type: string;
    consent_expiry_date: string | null;
    restrictions: string | null;
  };
  doctorName: string;
  patientName: string;
  onApprove: () => void;
  onDecline: () => void;
}

export const PatientConsentApprovalDialog: React.FC<PatientConsentApprovalDialogProps> = ({
  consent,
  doctorName,
  patientName,
  onApprove,
  onDecline
}) => {
  const [acknowledged, setAcknowledged] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApprove = async () => {
    if (!acknowledged) {
      toast.error('Please acknowledge that you understand the consent terms');
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('patient_marketing_consent')
        .update({
          consent_given: true,
          consent_date: new Date().toISOString()
        })
        .eq('id', consent.id);

      if (error) throw error;

      toast.success('Consent approved successfully');
      onApprove();
    } catch (error) {
      console.error('Error approving consent:', error);
      toast.error('Failed to approve consent');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDecline = async () => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('patient_marketing_consent')
        .delete()
        .eq('id', consent.id);

      if (error) throw error;

      toast.success('Consent request declined');
      onDecline();
    } catch (error) {
      console.error('Error declining consent:', error);
      toast.error('Failed to decline consent');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-modal">
      <Card className="max-w-2xl w-full p-6 space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
            <Share2 className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-2xl font-bold">Marketing Consent Request</h2>
          <p className="text-muted-foreground">
            Dr. {doctorName} is requesting your permission
          </p>
        </div>

        <div className="space-y-4">
          <div className="p-4 bg-muted/50 rounded-lg space-y-2">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 text-primary" />
              <h3 className="font-semibold">What This Means</h3>
            </div>
            <p className="text-sm text-muted-foreground">
              Your doctor would like permission to use before/after photos from your treatment 
              in social media marketing posts (Instagram, Facebook, etc.)
            </p>
          </div>

          <div className="grid gap-3">
            <div className="flex items-start gap-3 p-3 bg-green-500/5 rounded-lg">
              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-sm">You Will Receive</p>
                <p className="text-xs text-muted-foreground">
                  Professional marketing materials showcasing your transformation
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 bg-blue-500/5 rounded-lg">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
              <div className="space-y-1">
                <p className="font-medium text-sm">Your Privacy</p>
                <p className="text-xs text-muted-foreground">
                  Your identity will be protected. Only before/after photos will be used.
                </p>
              </div>
            </div>

            {consent.restrictions && (
              <div className="p-3 bg-orange-500/5 border border-orange-500/20 rounded-lg">
                <p className="font-medium text-sm mb-1">Special Requirements</p>
                <p className="text-xs text-muted-foreground">{consent.restrictions}</p>
              </div>
            )}
          </div>

          <div className="space-y-2 p-4 bg-muted/30 rounded-lg text-xs">
            <p><strong>Consent Type:</strong> Social Media Marketing</p>
            {consent.consent_expiry_date && (
              <p><strong>Valid Until:</strong> {format(new Date(consent.consent_expiry_date), 'MMMM d, yyyy')}</p>
            )}
            <p className="text-muted-foreground">
              You can withdraw this consent at any time by contacting your doctor.
            </p>
          </div>

          <div className="flex items-start gap-3 p-3 border rounded-lg">
            <Checkbox
              id="acknowledge"
              checked={acknowledged}
              onCheckedChange={(checked) => setAcknowledged(checked as boolean)}
            />
            <label
              htmlFor="acknowledge"
              className="text-sm leading-tight cursor-pointer"
            >
              I, <strong>{patientName}</strong>, understand and agree to allow Dr. {doctorName} 
              to use my before/after treatment photos for social media marketing purposes 
              as described above.
            </label>
          </div>
        </div>

        <div className="flex gap-3">
          <Button
            variant="outline"
            onClick={handleDecline}
            disabled={isSubmitting}
            className="flex-1"
          >
            <XCircle className="h-4 w-4 mr-2" />
            Decline
          </Button>
          <Button
            onClick={handleApprove}
            disabled={!acknowledged || isSubmitting}
            className="flex-1"
          >
            <CheckCircle className="h-4 w-4 mr-2" />
            {isSubmitting ? 'Approving...' : 'Approve Consent'}
          </Button>
        </div>
      </Card>
    </div>
  );
};
