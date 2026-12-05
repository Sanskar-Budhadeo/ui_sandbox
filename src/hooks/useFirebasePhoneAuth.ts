import { useState, useCallback, useEffect } from 'react';
import { 
  RecaptchaVerifier, 
  signInWithPhoneNumber, 
  ConfirmationResult, 
  UserCredential 
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';
import { useToast } from '@/hooks/use-toast';

export const useFirebasePhoneAuth = (containerId: string = 'recaptcha-container') => {
  const [loading, setLoading] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [recaptchaVerifier, setRecaptchaVerifier] = useState<RecaptchaVerifier | null>(null);
  const { toast } = useToast();

  // Initialize reCAPTCHA verifier
  const initRecaptcha = useCallback(() => {
    const auth = getFirebaseAuth();
    if (!auth) return null;

    if (recaptchaVerifier) {
      return recaptchaVerifier;
    }

    try {
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: 'invisible',
        callback: () => {
          // reCAPTCHA solved, allow signInWithPhoneNumber.
        },
        'expired-callback': () => {
          toast({
            title: 'reCAPTCHA Expired',
            description: 'Please try sending the OTP code again.',
            variant: 'destructive',
          });
        }
      });
      setRecaptchaVerifier(verifier);
      return verifier;
    } catch (error: any) {
      console.error('[Firebase Phone Auth] Error initializing RecaptchaVerifier:', error);
      return null;
    }
  }, [containerId, recaptchaVerifier, toast]);

  useEffect(() => {
    return () => {
      if (recaptchaVerifier) {
        try {
          recaptchaVerifier.clear();
        } catch {
          /* ignore cleanup errors */
        }
      }
    };
  }, [recaptchaVerifier]);

  // Send OTP to standard 10-digit phone (assumes +91 for India by default, or accepts full + format)
  const sendFirebaseOTP = useCallback(async (phone: string, countryCode: string = '+91') => {
    if (!isFirebaseConfigured) {
      throw new Error('Firebase environment variables are not configured in .env');
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      throw new Error('Firebase Auth is not initialized');
    }

    setLoading(true);
    try {
      // Standardize phone format (+91XXXXXXXXXX)
      const cleanDigits = phone.replace(/\D/g, '');
      const formattedPhone = phone.startsWith('+') 
        ? phone 
        : `${countryCode}${cleanDigits.slice(-10)}`;

      let verifier = recaptchaVerifier;
      if (!verifier) {
        verifier = initRecaptcha();
      }

      if (!verifier) {
        throw new Error('Could not initialize reCAPTCHA verifier for phone authentication.');
      }

      const result = await signInWithPhoneNumber(auth, formattedPhone, verifier);
      setConfirmationResult(result);
      
      toast({
        title: 'OTP Sent via Firebase',
        description: `Verification code sent to ${formattedPhone}`,
      });

      return result;
    } catch (error: any) {
      console.error('[Firebase Phone Auth] Send OTP Error:', error);
      // Reset reCAPTCHA on error
      if (recaptchaVerifier) {
        try { recaptchaVerifier.render().then(widgetId => (window as any).grecaptcha?.reset(widgetId)); } catch {}
      }
      toast({
        title: 'Firebase OTP Error',
        description: error.message || 'Failed to send OTP code via Firebase.',
        variant: 'destructive',
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [initRecaptcha, recaptchaVerifier, toast]);

  // Verify received OTP code
  const verifyFirebaseOTP = useCallback(async (code: string): Promise<UserCredential> => {
    if (!confirmationResult) {
      throw new Error('No pending OTP verification found. Please request a new OTP code.');
    }

    setLoading(true);
    try {
      const userCredential = await confirmationResult.confirm(code);
      toast({
        title: 'Phone Verified',
        description: 'Firebase phone authentication successful!',
      });
      return userCredential;
    } catch (error: any) {
      console.error('[Firebase Phone Auth] Verify OTP Error:', error);
      toast({
        title: 'Invalid OTP',
        description: error.message || 'Verification failed. Please check the code and try again.',
        variant: 'destructive',
      });
      throw error;
    } finally {
      setLoading(false);
    }
  }, [confirmationResult, toast]);

  return {
    sendFirebaseOTP,
    verifyFirebaseOTP,
    loading,
    hasPendingVerification: Boolean(confirmationResult),
    isConfigured: isFirebaseConfigured,
  };
};
