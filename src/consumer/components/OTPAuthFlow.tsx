import { forwardRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Smartphone, ShieldCheck, AlertCircle, UserPlus, LogIn } from "lucide-react";
import { useFirebasePhoneAuth } from "@/hooks/useFirebasePhoneAuth";

interface OTPAuthFlowProps {
  onSuccess: () => void;
  mode?: "sign_in" | "sign_up";
  onSwitchMode?: (mode: "sign_in" | "sign_up") => void;
}

export const OTPAuthFlow = forwardRef<HTMLDivElement, OTPAuthFlowProps>(({ onSuccess, mode = "sign_in", onSwitchMode }, ref) => {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [provider, setProvider] = useState<"gateway" | "firebase">("firebase");
  const [accountWarning, setAccountWarning] = useState<{
    type: "no_account" | "account_exists";
    message: string;
  } | null>(null);
  const { toast } = useToast();

  const { 
    sendFirebaseOTP, 
    verifyFirebaseOTP, 
    hasPendingVerification, 
    isConfigured: isFirebaseConfigured 
  } = useFirebasePhoneAuth("recaptcha-container");

  const startResendTimer = () => {
    setResendCooldown(60);
    const interval = setInterval(() => {
      setResendCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

const cleanErrorMessage = async (error: any, fallbackMessage: string): Promise<string> => {
  if (!error) return fallbackMessage;
  let raw = error.message || '';
  
  // Try extracting response JSON body from Supabase FunctionsHttpError context
  try {
    const ctx = (error as any)?.context;
    if (ctx && typeof ctx.text === 'function') {
      const bodyText = await ctx.text();
      try {
        const parsed = JSON.parse(bodyText);
        raw = parsed?.error || parsed?.message || raw;
      } catch {
        if (bodyText) raw = bodyText;
      }
    }
  } catch { /* ignore */ }

  // If raw contains HTML elements, strip them out
  if (typeof raw === 'string' && (raw.includes('<html') || raw.includes('<!DOCTYPE') || raw.includes('<body'))) {
    if (raw.includes('quota has been exceeded') || raw.includes('quota')) {
      return "Messaging limit exceeded. Please try again later or contact support.";
    }
    // Strip HTML markup
    const stripped = raw.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim();
    if (stripped.length > 0 && stripped.length < 150) {
      return stripped;
    }
    return fallbackMessage;
  }

  if (raw === 'Edge Function returned a non-2xx status code' || !raw) {
    return fallbackMessage;
  }

  return raw;
};

  const checkPhoneRegistration = async (phoneDigits: string): Promise<boolean> => {
    // 1. Check via RPC function first (fastest, PostgreSQL SECURITY DEFINER)
    try {
      const { data, error } = await (supabase.rpc as any)('check_phone_exists', {
        p_phone: phoneDigits,
      });
      if (!error && typeof data === 'boolean') {
        return data;
      }
    } catch {
      /* ignore and fall back to edge function */
    }

    // 2. Check via consumer-send-otp checkOnly parameter
    try {
      const { data, error } = await supabase.functions.invoke('consumer-send-otp', {
        body: { phone: phoneDigits, checkOnly: true },
      });
      if (!error && typeof data?.exists === 'boolean') {
        return data.exists;
      }
    } catch {
      /* ignore network errors */
    }

    return true;
  };

  const handleSendOTP = async () => {
    const cleanDigits = phone.replace(/\D/g, '').slice(-10);
    if (cleanDigits.length < 10) {
      toast({
        title: "Invalid Phone",
        description: "Please enter a valid 10-digit phone number",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setAccountWarning(null);

    try {
      // If signing in, verify account existence before triggering OTP/reCAPTCHA
      if (mode === 'sign_in') {
        const isRegistered = await checkPhoneRegistration(cleanDigits);
        if (!isRegistered) {
          setLoading(false);
          setAccountWarning({
            type: 'no_account',
            message: 'No account found with this mobile number. Please sign up to create your account.',
          });
          toast({
            title: "Account Not Found",
            description: "No account found with this mobile number. Please sign up first.",
            variant: "destructive",
          });
          return;
        }
      } else if (mode === 'sign_up') {
        const isRegistered = await checkPhoneRegistration(cleanDigits);
        if (isRegistered) {
          setLoading(false);
          setAccountWarning({
            type: 'account_exists',
            message: 'An account with this mobile number already exists. Please sign in instead.',
          });
          toast({
            title: "Account Already Exists",
            description: "An account with this mobile number already exists. Please sign in instead.",
          });
          return;
        }
      }

      if (provider === "firebase" && isFirebaseConfigured) {
        // Use Firebase Phone Authentication
        await sendFirebaseOTP(phone);
        setStep("otp");
        startResendTimer();
      } else {
        // Use Edge Function (WhatsApp / SMS gateway)
        const { data, error } = await supabase.functions.invoke('consumer-send-otp', {
          body: { phone },
        });

        if (error) {
          const detail = await cleanErrorMessage(error, 'Failed to send OTP. Please try again.');
          throw new Error(detail);
        }
        if (!data?.delivered) {
          throw new Error(data?.error || data?.message || 'Failed to send OTP. Please try again.');
        }

        const channel = data?.channel === 'sms' ? 'SMS' : 'WhatsApp';
        toast({
          title: "OTP Sent",
          description: data?.message || `Check your ${channel} for the verification code`,
        });

        setStep("otp");
        startResendTimer();
      }
    } catch (error: any) {
      // If Firebase failed, fallback automatically to edge function gateway (WhatsApp/SMS)
      if (provider === "firebase") {
        console.warn("Firebase OTP failed, attempting fallback to SMS/WhatsApp gateway:", error.message);
        setProvider("gateway");
        try {
          const { data, error: gatewayError } = await supabase.functions.invoke('consumer-send-otp', {
            body: { phone },
          });
          if (gatewayError) {
            const detail = await cleanErrorMessage(gatewayError, 'Failed to send OTP via gateway.');
            throw new Error(detail);
          }
          if (!data?.delivered) {
            throw new Error(data?.error || data?.message || 'Failed to send OTP. Please try again.');
          }
          const channel = data?.channel === 'sms' ? 'SMS' : 'WhatsApp';
          toast({
            title: "OTP Sent via Fallback",
            description: data?.message || `Check your ${channel} for the verification code`,
          });
          setStep("otp");
          startResendTimer();
          return;
        } catch (fallbackErr: any) {
          error = fallbackErr;
        }
      }
      const userFacingMsg = await cleanErrorMessage(error, "Failed to send OTP. Please try again.");
      toast({
        title: "Error",
        description: userFacingMsg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      toast({
        title: "Invalid OTP",
        description: "Please enter the 6-digit code",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      if (provider === "firebase" && hasPendingVerification) {
        // Verify via Firebase
        const userCredential = await verifyFirebaseOTP(otp);
        console.log("Firebase user authenticated:", userCredential.user.phoneNumber);

        // Clear previous session storage
        sessionStorage.removeItem('selectedPatient');
        sessionStorage.removeItem('doctorScanContext');
        sessionStorage.removeItem('currentSessionId');

        // Bridge session into Supabase so database RLS & profiles work automatically
        const { data, error } = await supabase.functions.invoke('consumer-verify-otp', {
          body: { phone, firebaseVerified: true },
        });

        if (error) {
          const detail = await cleanErrorMessage(error, 'Failed to establish application session.');
          throw new Error(detail);
        }

        if (data?.error) {
          throw new Error(data.error);
        }

        if (!data?.access_token || !data?.refresh_token) {
          throw new Error('No authentication session tokens returned. Please try logging in again.');
        }

        const { error: sessionError } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });

        if (sessionError) throw sessionError;

        toast({
          title: "Success",
          description: "Mobile login successful!",
        });

        onSuccess();
      } else {
        // Verify via Edge Function
        const { data, error } = await supabase.functions.invoke('consumer-verify-otp', {
          body: { phone, otp },
        });

        if (error) {
          const detail = await cleanErrorMessage(error, 'Invalid or expired OTP code.');
          throw new Error(detail);
        }
        
        if (data?.error) {
          throw new Error(data.error);
        }

        sessionStorage.removeItem('selectedPatient');
        sessionStorage.removeItem('doctorScanContext');
        sessionStorage.removeItem('currentSessionId');

        if (!data?.access_token || !data?.refresh_token) {
          throw new Error('Failed to establish user session. Please try logging in again.');
        }

        const { error: sessionError } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token,
        });
        
        if (sessionError) throw sessionError;

        toast({
          title: "Success",
          description: "Login successful!",
        });

        onSuccess();
      }
    } catch (error: any) {
      const userFacingMsg = await cleanErrorMessage(error, "Invalid or expired verification code.");
      toast({
        title: "Verification Failed",
        description: userFacingMsg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div ref={ref} className="space-y-4">
      {/* Invisible reCAPTCHA container for Firebase Auth */}
      <div id="recaptcha-container" />
          <p className="text-[10px] text-muted-foreground text-center">Protected by reCAPTCHA · Google <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Privacy</a> &amp; <a className="underline" href="https://policies.google.com/terms" target="_blank" rel="noreferrer">Terms</a></p>

      {step === "phone" ? (
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium">Mobile Number</label>
              <div className="flex gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setProvider("firebase")}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    provider === "firebase" 
                      ? "bg-primary text-primary-foreground font-medium" 
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  SMS
                </button>
                <button
                  type="button"
                  onClick={() => setProvider("gateway")}
                  className={`px-2 py-0.5 rounded transition-colors ${
                    provider === "gateway" 
                      ? "bg-primary text-primary-foreground font-medium" 
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  }`}
                >
                  WhatsApp
                </button>
              </div>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">
                +91
              </span>
              <Input
                type="tel"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value.replace(/\D/g, ''));
                  setAccountWarning(null);
                }}
                maxLength={10}
                className="text-lg pl-12"
              />
            </div>
          </div>

          {accountWarning && (
            <div
              className={`p-3 rounded-lg text-xs flex flex-col gap-2 transition-all duration-200 ${
                accountWarning.type === "no_account"
                  ? "bg-destructive/10 border border-destructive/25 text-destructive"
                  : "bg-primary/10 border border-primary/25 text-primary"
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span className="font-medium leading-relaxed">{accountWarning.message}</span>
              </div>
              {accountWarning.type === "no_account" && onSwitchMode && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAccountWarning(null);
                    onSwitchMode("sign_up");
                  }}
                  className="self-start text-xs h-8 mt-1 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Sign Up with this Number
                </Button>
              )}
              {accountWarning.type === "account_exists" && onSwitchMode && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setAccountWarning(null);
                    onSwitchMode("sign_in");
                  }}
                  className="self-start text-xs h-8 mt-1 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary flex items-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Switch to Sign In
                </Button>
              )}
            </div>
          )}

          <Button
            onClick={handleSendOTP}
            disabled={loading || phone.length < 10}
            className="w-full"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending OTP...
              </>
            ) : (
              <>
                <Smartphone className="mr-2 h-4 w-4" />
                Send OTP ({provider === "firebase" ? "SMS" : "WhatsApp"})
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-2 block">
              Enter OTP sent to +91 {phone} ({provider === "firebase" ? "SMS" : "WhatsApp"})
            </label>
            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={otp}
                onChange={(value) => setOtp(value)}
              >
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </div>
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setStep("phone");
                setOtp("");
              }}
              className="flex-1"
            >
              Change Number
            </Button>
            <Button
              onClick={handleVerifyOTP}
              disabled={loading || otp.length !== 6}
              className="flex-1"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Verify OTP
                </>
              )}
            </Button>
          </div>

          {resendCooldown > 0 ? (
            <p className="text-sm text-center text-muted-foreground">
              Resend OTP in {resendCooldown}s
            </p>
          ) : (
            <Button
              variant="ghost"
              onClick={handleSendOTP}
              disabled={loading}
              className="w-full"
            >
              Resend OTP
            </Button>
          )}
        </div>
      )}
    </div>
  );
});
OTPAuthFlow.displayName = 'OTPAuthFlow';
