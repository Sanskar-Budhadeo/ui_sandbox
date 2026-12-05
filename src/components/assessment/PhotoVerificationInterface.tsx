import { useState } from 'react';
import { AlertCircle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PhotoVerificationInterfaceProps {
  userId: string;
  profilePhotoUrl: string;
  assessmentPhotoBase64: string;
  assessmentType: 'skin' | 'hair';
  onVerificationComplete: (passed: boolean) => void;
  onCancel: () => void;
}

export const PhotoVerificationInterface = ({
  userId,
  profilePhotoUrl,
  assessmentPhotoBase64,
  assessmentType,
  onVerificationComplete,
  onCancel
}: PhotoVerificationInterfaceProps) => {
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationResult, setVerificationResult] = useState<any>(null);

  const verifyPhoto = async () => {
    setIsVerifying(true);
    try {
      const { data, error } = await supabase.functions.invoke('verify-profile-photo', {
        body: {
          profilePhotoUrl,
          assessmentPhotoBase64,
          userId,
          assessmentType
        }
      });

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || 'Verification failed');
      }

      setVerificationResult(data.verification);

      if (data.verification.status === 'passed') {
        toast.success('Photo verification successful!');
        setTimeout(() => onVerificationComplete(true), 1500);
      } else if (data.verification.status === 'failed') {
        toast.error('Photo verification failed. Photos do not match.');
      } else {
        toast.warning('Verification requires manual review.');
      }
    } catch (error) {
      console.error('Verification error:', error);
      toast.error('Verification failed. Please try again.');
      onVerificationComplete(false);
    } finally {
      setIsVerifying(false);
    }
  };

  // Auto-start verification when component mounts
  useState(() => {
    verifyPhoto();
  });

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <h3 className="text-lg font-semibold">Verifying Your Identity</h3>
        <p className="text-sm text-muted-foreground">
          Comparing your profile photo with the captured image...
        </p>
      </div>

      {isVerifying && (
        <div className="flex flex-col items-center gap-4 py-8">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Analyzing facial features...</p>
        </div>
      )}

      {!isVerifying && verificationResult && (
        <Alert className={
          verificationResult.status === 'passed' ? 'border-green-500 bg-green-50' :
          verificationResult.status === 'failed' ? 'border-red-500 bg-red-50' :
          'border-yellow-500 bg-yellow-50'
        }>
          {verificationResult.status === 'passed' && (
            <CheckCircle className="h-4 w-4 text-green-600" />
          )}
          {verificationResult.status === 'failed' && (
            <XCircle className="h-4 w-4 text-red-600" />
          )}
          {verificationResult.status === 'manual_review' && (
            <AlertCircle className="h-4 w-4 text-yellow-600" />
          )}
          <AlertDescription>
            {verificationResult.status === 'passed' && (
              <>
                <strong>Verification Successful!</strong>
                <p className="text-sm mt-1">
                  Similarity Score: {verificationResult.similarity_score}%
                </p>
                <p className="text-sm">You may proceed with the assessment.</p>
              </>
            )}
            {verificationResult.status === 'failed' && (
              <>
                <strong>Verification Failed</strong>
                <p className="text-sm mt-1">
                  The captured image does not match your profile photo.
                </p>
                <p className="text-sm">
                  Similarity Score: {verificationResult.similarity_score}%
                </p>
                <p className="text-sm font-medium mt-2">
                  Please ensure you're the profile owner or update your profile photo.
                </p>
              </>
            )}
            {verificationResult.status === 'manual_review' && (
              <>
                <strong>Manual Review Required</strong>
                <p className="text-sm mt-1">
                  We couldn't verify automatically. Please contact support.
                </p>
              </>
            )}
          </AlertDescription>
        </Alert>
      )}

      {!isVerifying && verificationResult && verificationResult.status === 'failed' && (
        <div className="flex gap-2 justify-center">
          <Button onClick={() => verifyPhoto()} variant="outline">
            Try Again
          </Button>
          <Button onClick={onCancel} variant="outline">
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
};
