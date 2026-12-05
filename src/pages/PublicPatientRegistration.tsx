import { useState, useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Stepper } from '@/components/ui/stepper';
import { CheckCircle, ClipboardList, Loader2, User, FileText, History } from 'lucide-react';
import { toast } from 'sonner';
import { PhoneInput } from '@/components/ui/phone-input';
import { validatePhone } from '@/lib/phone';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { composePatientFullName } from '@/lib/patients/patientNameParts';

import { MEDIKNO_LOGO_URL } from '@/lib/constants';
const MEDIKNO_LOGO = MEDIKNO_LOGO_URL;

const STEPS = [
  { title: 'Registration', icon: User },
  { title: 'Questionnaire', icon: FileText },
  { title: 'History', icon: History },
];

const FIELD_ORDER = ['first_name', 'last_name', 'phone', 'email', 'gender', 'birth_date'] as const;

export default function PublicPatientRegistration() {
  const { branchId } = useParams<{ branchId: string }>();
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);

  // Capture UTM parameters
  const utmParams = useMemo(() => ({
    utm_source: searchParams.get('utm_source') || null,
    utm_medium: searchParams.get('utm_medium') || null,
    utm_campaign: searchParams.get('utm_campaign') || null,
    utm_term: searchParams.get('utm_term') || null,
  }), [searchParams]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Step 1: Registration
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const fullName = composePatientFullName({ firstName, middleName, lastName });
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('');
  const [dob, setDob] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const clearFieldError = (key: string) =>
    setFieldErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev));

  // Step 2: Pre-visit questionnaire
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [duration, setDuration] = useState('');
  const [medications, setMedications] = useState('');
  const [allergies, setAllergies] = useState('');
  const [chronicConditions, setChronicConditions] = useState('');

  // Step 3: Previous visits
  const [hasPriorVisit, setHasPriorVisit] = useState(false);
  const [priorDoctorNotes, setPriorDoctorNotes] = useState('');

  // Fetch branch + clinic data
  const { data: branchData, isLoading, error } = useQuery({
    queryKey: ['public-registration-branch', branchId],
    queryFn: async () => {
      if (!branchId) throw new Error('No branch ID');
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code, clinic_id, settings, is_active, clinics(clinic_name, clinic_logo_url)')
        .eq('id', branchId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!branchId,
  });

  const registrationDisabled = !branchData?.is_active || (branchData?.settings as any)?.registration_enabled === false;
  const clinicName = (branchData as any)?.clinics?.clinic_name || 'Clinic';
  const clinicLogo = (branchData as any)?.clinics?.clinic_logo_url;
  const branchName = branchData?.branch_name;
  const clinicId = branchData?.clinic_id;
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(clinicId);

  const validateStep1 = () => {
    if (dobPolicyLoading || dobPolicyError) {
      toast.error('Clinic settings unavailable. Please try again.');
      return false;
    }
    const next: Record<string, string> = {};

    if (firstName.trim().length < 2) {
      next.first_name = 'Please enter your first name (at least 2 characters).';
    }
    if (!lastName.trim()) {
      next.last_name = 'Please enter your last name.';
    }
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.valid) {
      next.phone = phoneCheck.error || 'Enter a valid phone number with country code.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address, or leave it blank.';
    }
    if (!gender) {
      next.gender = 'Please select a gender.';
    }
    if (requirePatientDob && !dob) next.birth_date = 'Date of birth is required.';
    if (dob) {
      const parsed = new Date(dob);
      if (Number.isNaN(parsed.getTime())) {
        next.birth_date = 'Enter a valid date of birth.';
      } else if (parsed.getTime() > Date.now()) {
        next.birth_date = 'Date of birth cannot be in the future.';
      }
    }

    setFieldErrors(next);
    const firstKey = FIELD_ORDER.find((k) => next[k]);
    if (firstKey) {
      setCurrentStep(1);
      requestAnimationFrame(() => {
        document.querySelector<HTMLElement>(`[data-field="${firstKey}"]`)?.focus();
      });
      toast.error(next[firstKey]);
      return false;
    }
    return true;
  };

  /** Turn a backend failure into a message a patient can act on. */
  const resolveBackendError = async (err: any): Promise<{ message: string; field?: string }> => {
    let payload: any = null;
    try {
      const ctxResponse = err?.context instanceof Response ? err.context : err?.context?.response;
      if (ctxResponse && typeof ctxResponse.json === 'function') {
        payload = await ctxResponse.clone().json();
      }
    } catch {
      payload = null;
    }

    const raw: string = payload?.error || '';
    const field: string | undefined = payload?.field;

    if (raw) {
      if (/already (registered|exists)|duplicate/i.test(raw)) {
        return { message: 'This mobile number is already registered at this clinic. Please visit the front desk.', field: 'phone' };
      }
      return { message: raw, field };
    }

    const transport = String(err?.message || '');
    if (/non-2xx|Failed to send a request|FunctionsFetchError/i.test(transport)) {
      return { message: 'Could not complete registration — please check your details and try again.' };
    }
    return { message: transport || 'Could not complete registration — please try again.' };
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !clinicId) return;
    const normalizedPhone = validatePhone(phone).normalized;

    setSubmitting(true);
    try {
      // Fetch a doctor_id for this clinic
      const { data: doctors } = await supabase
        .from('doctor_profiles')
        .select('user_id')
        .eq('clinic_id', clinicId)
        .limit(1);

      const doctorId = doctors?.[0]?.user_id;
      if (!doctorId) {
        toast.error('This clinic is not accepting online registration yet. Please contact the front desk.');
        setSubmitting(false);
        return;
      }

      // Call kiosk-patient-register
      const { data: regResult, error: regError } = await supabase.functions.invoke('kiosk-patient-register', {
        body: {
          doctor_id: doctorId,
          action_type: 'register_new',
          branch_id: branchId || undefined,
          patient_data: {
            full_name: fullName.trim(),
            phone: normalizedPhone,
            email: email.trim() || undefined,
            gender: gender || undefined,
            birth_date: dob || undefined,
          },
          source: 'self_registration',
        },
      });

      if (regError) throw regError;

      const patientId = regResult?.patient?.id;

      // Save enquiry record
      await supabase.from('patient_enquiries').insert({
        clinic_id: clinicId,
        branch_id: branchId || null,
        full_name: fullName,
        phone: normalizedPhone,
        email: email || null,
        gender: gender || null,
        date_of_birth: dob || null,
        purpose: chiefComplaint || 'Self Registration',
        notes: [
          chiefComplaint && `Chief complaint: ${chiefComplaint}`,
          duration && `Duration: ${duration}`,
          medications && `Medications: ${medications}`,
          allergies && `Allergies: ${allergies}`,
          chronicConditions && `Chronic conditions: ${chronicConditions}`,
          hasPriorVisit && `Has prior doctor visit. ${priorDoctorNotes}`,
        ].filter(Boolean).join('\n'),
        source: utmParams.utm_source ? `self_registration (${utmParams.utm_source})` : 'self_registration',
        status: 'converted',
        converted_patient_id: patientId || null,
        converted_at: new Date().toISOString(),
        utm_source: utmParams.utm_source,
        utm_medium: utmParams.utm_medium,
        utm_campaign: utmParams.utm_campaign,
        utm_term: utmParams.utm_term,
      });

      setSubmitted(true);
    } catch (err: any) {
      const { message, field } = await resolveBackendError(err);
      if (field) {
        setFieldErrors({ [field]: message });
        setCurrentStep(1);
        requestAnimationFrame(() => {
          document.querySelector<HTMLElement>(`[data-field="${field}"]`)?.focus();
        });
      }
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const PoweredByFooter = () => (
    <div className="pb-4 flex items-center justify-center gap-2 border-t border-border/50 pt-4 mx-4">
      <span className="text-xs text-muted-foreground">Powered by</span>
      <img src={MEDIKNO_LOGO} alt="Medikno" className="h-5 w-5 object-contain" />
      <span className="text-xs font-semibold text-foreground">Medikno</span>
    </div>
  );

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !branchData) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2">Form Not Available</h2>
            <p className="text-muted-foreground">This registration form is no longer active or doesn't exist.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (registrationDisabled) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            <ClipboardList className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-semibold mb-2">Registration Unavailable</h2>
            <p className="text-muted-foreground">Self-registration is currently not available for this branch. Please contact the clinic directly.</p>
          </CardContent>
          <PoweredByFooter />
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full text-center">
          <CardContent className="py-12">
            {clinicLogo && (
              <img src={clinicLogo} alt={clinicName} className="h-10 w-auto mx-auto mb-3 object-contain" />
            )}
            <CheckCircle className="h-16 w-16 text-scoring-excellent mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Registration Successful!</h2>
            <p className="text-muted-foreground">
              Thank you, {fullName}. You have been registered at {clinicName}.
              {branchName && ` (${branchName})`}
            </p>
          </CardContent>
          <PoweredByFooter />
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-start justify-center p-4 pt-8">
      <Card className="max-w-xl w-full">
        <CardHeader className="text-center">
          {clinicLogo && (
            <img src={clinicLogo} alt={clinicName} className="h-14 w-auto mx-auto mb-2 object-contain" />
          )}
          <CardTitle className="text-xl">{clinicName}</CardTitle>
          {branchName && (
            <p className="text-sm text-muted-foreground -mt-1">{branchName}</p>
          )}
          <CardDescription>Patient Self-Registration</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Stepper steps={STEPS} currentStep={currentStep} />

          {/* Step 1: Registration Info */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="min-w-0">
                  <Label>First Name <span className="text-destructive">*</span></Label>
                  <Input
                    data-field="first_name"
                    aria-invalid={!!fieldErrors.first_name}
                    className={fieldErrors.first_name ? 'border-destructive' : undefined}
                    value={firstName}
                    onChange={(e) => { setFirstName(e.target.value); clearFieldError('first_name'); }}
                    placeholder="e.g. Priya"
                    autoComplete="given-name"
                  />
                  {fieldErrors.first_name && <p className="text-xs text-destructive mt-1">{fieldErrors.first_name}</p>}
                </div>
                <div className="min-w-0">
                  <Label>Middle Name</Label>
                  <Input
                    data-field="middle_name"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    placeholder="Optional"
                    autoComplete="additional-name"
                  />
                </div>
                <div className="min-w-0">
                  <Label>Last Name <span className="text-destructive">*</span></Label>
                  <Input
                    data-field="last_name"
                    aria-invalid={!!fieldErrors.last_name}
                    className={fieldErrors.last_name ? 'border-destructive' : undefined}
                    value={lastName}
                    onChange={(e) => { setLastName(e.target.value); clearFieldError('last_name'); }}
                    placeholder="e.g. Sharma"
                    autoComplete="family-name"
                  />
                  {fieldErrors.last_name && <p className="text-xs text-destructive mt-1">{fieldErrors.last_name}</p>}
                </div>
              </div>
              <div>
                <Label>Phone <span className="text-destructive">*</span></Label>
                <PhoneInput
                  data-field="phone"
                  aria-invalid={!!fieldErrors.phone}
                  className={fieldErrors.phone ? 'border-destructive' : undefined}
                  value={phone}
                  onChange={(value) => { setPhone(value); clearFieldError('phone'); }}
                />
                {fieldErrors.phone && <p className="text-xs text-destructive mt-1">{fieldErrors.phone}</p>}
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  data-field="email"
                  aria-invalid={!!fieldErrors.email}
                  className={fieldErrors.email ? 'border-destructive' : undefined}
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); clearFieldError('email'); }}
                  placeholder="Enter email (optional)"
                  type="email"
                />
                {fieldErrors.email && <p className="text-xs text-destructive mt-1">{fieldErrors.email}</p>}
              </div>
              <div>
                <Label>Gender <span className="text-destructive">*</span></Label>
                <Select value={gender} onValueChange={(v) => { setGender(v); clearFieldError('gender'); }}>
                  <SelectTrigger
                    data-field="gender"
                    aria-invalid={!!fieldErrors.gender}
                    className={fieldErrors.gender ? 'border-destructive' : undefined}
                  >
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                {fieldErrors.gender && <p className="text-xs text-destructive mt-1">{fieldErrors.gender}</p>}
              </div>
              <div>
                <Label>Date of Birth {requirePatientDob ? '*' : '(Optional)'}</Label>
                <Input
                  data-field="birth_date"
                  aria-invalid={!!fieldErrors.birth_date}
                  className={fieldErrors.birth_date ? 'border-destructive' : undefined}
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={dob}
                  onChange={(e) => { setDob(e.target.value); clearFieldError('birth_date'); }}
                />
                {fieldErrors.birth_date && <p className="text-xs text-destructive mt-1">{fieldErrors.birth_date}</p>}
              </div>
              <Button className="w-full" onClick={() => { if (validateStep1()) setCurrentStep(2); }}>
                Next
              </Button>
            </div>
          )}

          {/* Step 2: Pre-visit Questionnaire */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div>
                <Label>Chief Complaint</Label>
                <Textarea value={chiefComplaint} onChange={(e) => setChiefComplaint(e.target.value)} placeholder="What brings you in today?" />
              </div>
              <div>
                <Label>Duration</Label>
                <Input value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="e.g. 2 weeks, 3 months" />
              </div>
              <div>
                <Label>Current Medications</Label>
                <Textarea value={medications} onChange={(e) => setMedications(e.target.value)} placeholder="List any medications you're currently taking" />
              </div>
              <div>
                <Label>Known Allergies</Label>
                <Input value={allergies} onChange={(e) => setAllergies(e.target.value)} placeholder="Any known allergies" />
              </div>
              <div>
                <Label>Chronic Conditions</Label>
                <Input value={chronicConditions} onChange={(e) => setChronicConditions(e.target.value)} placeholder="e.g. Diabetes, Hypertension" />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setCurrentStep(1)}>Back</Button>
                <Button className="flex-1" onClick={() => setCurrentStep(3)}>Next</Button>
              </div>
            </div>
          )}

          {/* Step 3: Previous Visits */}
          {currentStep === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <Label className="text-sm">Have you visited another doctor for this condition?</Label>
                <Switch checked={hasPriorVisit} onCheckedChange={setHasPriorVisit} />
              </div>
              {hasPriorVisit && (
                <div>
                  <Label>Previous Doctor / Treatment Notes</Label>
                  <Textarea value={priorDoctorNotes} onChange={(e) => setPriorDoctorNotes(e.target.value)} placeholder="Describe previous treatments or prescriptions" />
                </div>
              )}
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setCurrentStep(2)}>Back</Button>
                <Button className="flex-1" onClick={handleSubmit} disabled={submitting}>
                  {submitting ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Registering...</>
                  ) : 'Register'}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
        <PoweredByFooter />
      </Card>
    </div>
  );
}
