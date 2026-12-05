import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Paperclip, ShieldCheck, Stethoscope } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { MEDIKNO_LOGO_URL } from '@/lib/constants';

type FilePayload = { name: string; contentType: string; base64: string };

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const fileToPayload = (file: File): Promise<FilePayload> =>
  new Promise((resolve, reject) => {
    if (file.size > MAX_FILE_SIZE) return reject(new Error(`${file.name} must be under 5 MB`));
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({ name: file.name, contentType: file.type || 'application/octet-stream', base64 });
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });

export const GPDermaRegister: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    medical_license_number: '',
    specialization: 'General Physician',
    years_of_experience: '',
    address: '',
  });
  const [certificate, setCertificate] = useState<File | null>(null);
  const [idProof, setIdProof] = useState<File | null>(null);

  const updateField = (field: keyof typeof formData, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const stepTitles = ['Doctor details', 'Practice details', 'Security & documents'];

  const stepValid = (index: number) => {
    if (index === 0) return !!(formData.full_name && formData.phone && formData.email);
    if (index === 1) return !!formData.medical_license_number;
    return !!(formData.password && formData.confirm_password);
  };

  const handleNext = () => {
    if (!stepValid(step)) {
      toast({ title: 'Missing details', description: 'Please fill the required fields on this step.', variant: 'destructive' });
      return;
    }
    setStep((s) => Math.min(s + 1, 2));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    for (let i = 0; i < 3; i += 1) {
      if (!stepValid(i)) {
        toast({ title: 'Missing details', description: 'Please complete all required fields.', variant: 'destructive' });
        if (isMobile) setStep(i);
        return;
      }
    }
    if (formData.password !== formData.confirm_password) {
      toast({ title: 'Password mismatch', description: 'Please re-enter the same password.', variant: 'destructive' });
      return;
    }
    if (formData.password.length < 8) {
      toast({ title: 'Password too short', description: 'Use at least 8 characters.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const [certificatePayload, idProofPayload] = await Promise.all([
        certificate ? fileToPayload(certificate) : Promise.resolve(null),
        idProof ? fileToPayload(idProof) : Promise.resolve(null),
      ]);
      const { data, error } = await supabase.functions.invoke('self-register-gp-derma', {
        body: {
          ...formData,
          years_of_experience: formData.years_of_experience ? Number(formData.years_of_experience) : null,
          certificate: certificatePayload,
          id_proof: idProofPayload,
        },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });
      if (signInError) setSubmittedEmail(formData.email);
      else navigate('/gp-derma/status', { replace: true });
    } catch (error: any) {
      toast({
        title: 'Registration failed',
        description: error?.message || 'Could not submit GP-Derma registration.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  if (submittedEmail) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-card border border-border rounded-2xl shadow-xl p-6 text-center">
          <CheckCircle2 className="h-12 w-12 text-scoring-excellent mx-auto mb-4" />
          <h1 className="text-heading-sm font-bold text-foreground">Registration submitted</h1>
          <p className="text-body-sm text-muted-foreground mt-2">
            Your GP-Derma request for {submittedEmail} is pending Medikno admin approval.
          </p>
          <Button className="w-full mt-6" onClick={() => navigate('/gp-derma/login', { replace: true })}>
            Back to login
          </Button>
        </div>
      </div>
    );
  }

  const FileWidget: React.FC<{
    id: string;
    label: string;
    file: File | null;
    onFile: (f: File | null) => void;
  }> = ({ id, label, file, onFile }) => (
    <label
      htmlFor={id}
      className={`flex items-center gap-2 px-3 h-10 rounded-md border cursor-pointer transition-colors ${
        file ? 'border-primary bg-primary/5' : 'border-dashed border-border bg-muted/20 hover:border-primary'
      }`}
    >
      <Paperclip className={`h-4 w-4 shrink-0 ${file ? 'text-primary' : 'text-muted-foreground'}`} />
      <span className="text-body-xs font-medium text-foreground truncate flex-1">
        {file ? file.name : label}
      </span>
      {file && <CheckCircle2 className="h-4 w-4 text-scoring-excellent shrink-0" />}
      <Input
        id={id}
        type="file"
        accept="application/pdf,image/*"
        className="sr-only"
        onChange={(e) => onFile(e.target.files?.[0] ?? null)}
        disabled={loading}
      />
    </label>
  );

  return (
    <div className="min-h-[100dvh] w-full bg-background flex items-center justify-center p-3 sm:p-4 md:p-6">
      <div className="w-full max-w-5xl bg-card border border-border/60 rounded-2xl shadow-xl flex flex-col overflow-hidden max-h-[calc(100dvh-1.5rem)] md:max-h-[calc(100dvh-3rem)]">

        {/* Compact noir header strip */}
        <div className="relative bg-[#0a0a0a] text-white px-5 py-3 flex items-center justify-between overflow-hidden shrink-0">
          <div className="absolute -top-10 -left-10 w-40 h-40 bg-emerald-500/25 rounded-full blur-3xl" />
          <div className="absolute -bottom-10 right-10 w-32 h-32 bg-emerald-500/15 rounded-full blur-2xl" />
          <div className="relative z-10 flex items-center gap-3">
            <img
              src={MEDIKNO_LOGO_URL}
              alt="Medikno"
              className="h-9 w-9 rounded-lg object-contain bg-white/10 border border-white/15 p-1"
            />
            <div>
              <div className="text-body-sm font-bold leading-tight">
                GP Dermatoscope <span className="text-emerald-400">Registration</span>
              </div>
              <div className="text-[11px] text-white/60 leading-tight">Six-month free trial · Admin verified</div>
            </div>
          </div>
          <div className="relative z-10 flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 font-medium">
              <Stethoscope className="w-3 h-3" /> Doctor account
            </span>
            <Link
              to="/gp-derma/login"
              className="inline-flex items-center gap-1 text-[11px] text-white/70 hover:text-white px-2 py-1 rounded-md hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Login
            </Link>
          </div>
        </div>

        {/* Mobile step indicator */}
        {isMobile && (
          <div className="shrink-0 px-4 pt-3 pb-1">
            <div className="flex items-center gap-2">
              {stepTitles.map((title, i) => (
                <div key={title} className="flex-1">
                  <div className={`h-1 rounded-full ${i <= step ? 'bg-primary' : 'bg-muted'}`} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="text-body-sm font-semibold text-foreground">{stepTitles[step]}</span>
              <span className="text-[11px] text-muted-foreground">Step {step + 1} of 3</span>
            </div>
          </div>
        )}

        {/* Form body */}
        <form onSubmit={handleSubmit} className="flex-1 flex flex-col p-4 sm:p-5 gap-3 min-h-0 overflow-y-auto">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(!isMobile || step === 0) && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-name" className="text-[11px]">Full name *</Label>
                  <Input id="gp-reg-name" className="h-9" value={formData.full_name} onChange={(e) => updateField('full_name', e.target.value)} placeholder="Dr. Full Name" required disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-phone" className="text-[11px]">Phone *</Label>
                  <Input id="gp-reg-phone" className="h-9" value={formData.phone} onChange={(e) => updateField('phone', e.target.value)} placeholder="+91..." required disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-email" className="text-[11px]">Email *</Label>
                  <Input id="gp-reg-email" type="email" className="h-9" value={formData.email} onChange={(e) => updateField('email', e.target.value)} placeholder="doctor@clinic.com" required disabled={loading} />
                </div>
              </>
            )}
            {(!isMobile || step === 1) && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-license" className="text-[11px]">Medical council reg. *</Label>
                  <Input id="gp-reg-license" className="h-9" value={formData.medical_license_number} onChange={(e) => updateField('medical_license_number', e.target.value)} placeholder="Registration number" required disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-specialization" className="text-[11px]">Specialization</Label>
                  <Input id="gp-reg-specialization" className="h-9" value={formData.specialization} onChange={(e) => updateField('specialization', e.target.value)} disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-years" className="text-[11px]">Years of experience</Label>
                  <Input id="gp-reg-years" type="number" min="0" max="70" className="h-9" value={formData.years_of_experience} onChange={(e) => updateField('years_of_experience', e.target.value)} placeholder="e.g. 8" disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-address" className="text-[11px]">Clinic address</Label>
                  <Input id="gp-reg-address" className="h-9" value={formData.address} onChange={(e) => updateField('address', e.target.value)} placeholder="Clinic name, city" disabled={loading} />
                </div>
              </>
            )}
            {(!isMobile || step === 2) && (
              <>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-password" className="text-[11px]">Password *</Label>
                  <Input id="gp-reg-password" type="password" className="h-9" value={formData.password} onChange={(e) => updateField('password', e.target.value)} placeholder="Min 8 characters" required disabled={loading} />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="gp-reg-confirm" className="text-[11px]">Confirm password *</Label>
                  <Input id="gp-reg-confirm" type="password" className="h-9" value={formData.confirm_password} onChange={(e) => updateField('confirm_password', e.target.value)} placeholder="Repeat password" required disabled={loading} />
                </div>
              </>
            )}
          </div>

          {/* File widgets row */}
          {(!isMobile || step === 2) && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-[11px]">Doctor certificate <span className="text-muted-foreground">(PDF/image, max 5 MB)</span></Label>
                <FileWidget id="gp-reg-certificate" label="Attach medical council certificate" file={certificate} onFile={setCertificate} />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px]">ID proof <span className="text-muted-foreground">(PDF/image, max 5 MB)</span></Label>
                <FileWidget id="gp-reg-id" label="Attach government ID proof" file={idProof} onFile={setIdProof} />
              </div>
            </div>
          )}

          {/* Footer widgets + submit */}
          <div className="mt-auto pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center gap-3 sticky bottom-0 bg-card">
            <div className="hidden sm:flex items-center gap-2 text-[11px] text-muted-foreground flex-1">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              Account is created as pending &amp; inactive. Admin approval activates the six-month trial.
            </div>
            {isMobile ? (
              <div className="flex items-center gap-2">
                {step > 0 && (
                  <Button type="button" variant="outline" className="h-11 flex-1" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={loading}>
                    <ArrowLeft className="mr-1.5 h-4 w-4" />Back
                  </Button>
                )}
                {step < 2 ? (
                  <Button type="button" className="h-11 flex-1" onClick={handleNext}>
                    Next<ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                ) : (
                  <Button type="submit" className="h-11 flex-1" disabled={loading}>
                    {loading ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting...</>) : 'Submit for approval'}
                  </Button>
                )}
              </div>
            ) : (
              <Button type="submit" className="h-10 px-6 sm:min-w-[220px]" disabled={loading}>
                {loading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Submitting...</>
                ) : (
                  'Submit for approval'
                )}
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default GPDermaRegister;
