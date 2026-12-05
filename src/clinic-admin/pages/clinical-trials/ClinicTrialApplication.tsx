/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClinic } from '@/hooks/useClinic';
import { useClinicTrialAccess } from '@/hooks/useClinicTrialAccess';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { FlaskConical, Clock, CheckCircle2, XCircle, Send } from 'lucide-react';
import { Loader2 } from 'lucide-react';

export default function ClinicTrialApplication() {
  const { user } = useAuth();
  const { clinic } = useClinic();
  const { status, application, loading } = useClinicTrialAccess(clinic?.id || null);
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (!clinic?.id || !user?.id) throw new Error('Missing clinic or user');
      const { error } = await supabase.from('clinical_trial_applications').insert({
        clinic_id: clinic.id,
        applied_by: user.id,
        application_reason: reason || null,
        status: 'pending',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clinic-trial-access'] });
      toast.success('Application submitted successfully');
      setReason('');
    },
    onError: (e: any) => toast.error(e.message),
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (status === 'approved') {
    return (
      <Card className="border-scoring-excellent/30 bg-scoring-excellent/5">
        <CardContent className="pt-6 text-center space-y-3">
          <CheckCircle2 className="h-12 w-12 mx-auto text-scoring-excellent" />
          <h3 className="text-lg font-semibold">Clinical Trial Access Approved</h3>
          <p className="text-sm text-muted-foreground">
            Your clinic has been approved for clinical trial features. Use the sidebar navigation to access trial modules.
          </p>
          <Badge variant="default">Approved</Badge>
        </CardContent>
      </Card>
    );
  }

  if (status === 'pending') {
    return (
      <Card className="border-amber-500/30 bg-amber-50 dark:bg-amber-950/20">
        <CardContent className="pt-6 text-center space-y-3">
          <Clock className="h-12 w-12 mx-auto text-amber-500" />
          <h3 className="text-lg font-semibold">Application Under Review</h3>
          <p className="text-sm text-muted-foreground">
            Your application for clinical trial access is being reviewed by the Medikno team.
            You'll be notified once a decision is made.
          </p>
          <Badge variant="secondary">Pending Review</Badge>
          {application?.application_reason && (
            <p className="text-xs text-muted-foreground italic mt-2">
              Your reason: "{application.application_reason}"
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  if (status === 'rejected') {
    return (
      <Card className="border-destructive/30 bg-destructive/5">
        <CardContent className="pt-6 space-y-4">
          <div className="text-center space-y-3">
            <XCircle className="h-12 w-12 mx-auto text-destructive" />
            <h3 className="text-lg font-semibold">Application Rejected</h3>
            {application?.rejection_reason && (
              <p className="text-sm text-muted-foreground">
                Reason: {application.rejection_reason}
              </p>
            )}
            <Badge variant="destructive">Rejected</Badge>
          </div>
          <div className="border-t pt-4 space-y-3">
            <p className="text-sm font-medium">Re-apply for access</p>
            <Textarea
              placeholder="Explain why your clinic needs clinical trial access..."
              value={reason}
              onChange={e => setReason(e.target.value)}
              rows={3}
            />
            <Button onClick={() => applyMutation.mutate()} disabled={applyMutation.isPending}>
              <Send className="h-4 w-4 mr-2" />
              {applyMutation.isPending ? 'Submitting...' : 'Re-Apply'}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // status === 'none'
  return (
    <div className="space-y-6">
      <div>
        <h1 className="sr-only">Clinical Trials</h1>
        <p className="text-muted-foreground">Apply for clinical trial access to validate AI diagnostics</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <FlaskConical className="h-8 w-8 text-primary" />
            <div>
              <CardTitle>Apply for Clinical Trial Access</CardTitle>
              <CardDescription>
                Get access to the Clinical Trial Management System (CTMS) — enrollment, eCRF, adverse event tracking, and concordance analytics.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            placeholder="Tell us why your clinic wants to participate in clinical trials..."
            value={reason}
            onChange={e => setReason(e.target.value)}
            rows={4}
          />
          <Button onClick={() => applyMutation.mutate()} disabled={applyMutation.isPending || !reason.trim()}>
            <Send className="h-4 w-4 mr-2" />
            {applyMutation.isPending ? 'Submitting...' : 'Submit Application'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
