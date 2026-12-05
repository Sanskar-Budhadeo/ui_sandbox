import { loadClinicDoctors } from '@/lib/clinicDoctors';

import React, { useState, useEffect, useCallback } from 'react';
import { ReferralFields } from '@/shared/components/patients/ReferralFields';
import { emptyReferral, hasReferral, saveClinicPatientReferral, type ReferralValue } from '@/lib/patients/patientReferral';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Plus, X, UserPlus, Loader2, UserCheck, User, Stethoscope, AlertTriangle, Link, Megaphone, IdCard } from 'lucide-react';
import { normalizePhone, validatePhone, sanitizePhoneInput } from '@/lib/phone';
import { PhoneInput } from '@/components/ui/phone-input';
import { classifyMatch } from '@/lib/patientMatch';
import { resolveClinicId } from '@/shared/hooks/usePatientSearch';
import { usePatientDobRequirement } from '@/hooks/usePatientDobRequirement';
import { composePatientFullName } from '@/lib/patients/patientNameParts';

async function fnErrorMessage(error: any, fallback: string): Promise<string> {
  try { const b = await error?.context?.json?.(); if (b?.error) return b.error; } catch { /* ignore */ }
  return error?.message || fallback;
}
import {
  PatientCustomFieldsSection,
  savePatientCustomFieldValues,
  usePatientCustomFields,
} from '@/components/patients/PatientCustomFieldsSection';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'mr', label: 'Marathi' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'bn', label: 'Bengali' },
  { code: 'pa', label: 'Punjabi' },
];


const LEAD_SOURCES = [
  'Walk-in', 'Google', 'Instagram', 'Facebook', 'WhatsApp',
  'Referral', 'Doctor Referral', 'Camp', 'Newspaper', 'Other',
];

interface AddPatientDialogProps {
  doctorId?: string;
  onPatientAdded: (patientId: string) => void;
  children?: React.ReactNode;
  /** Render as a right-side Sheet instead of a centered Dialog. */
  variant?: 'dialog' | 'sheet';
  /** Optional controlled open state. When provided, hides the internal trigger. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Clinic the patient belongs to. Required when `allowDoctorSelection` is used. */
  clinicId?: string;
  /** Show a doctor picker listing every active doctor of the clinic (+ "All doctors"). */
  allowDoctorSelection?: boolean;
}


interface DuplicateMatch {
  id: string;
  full_name: string;
  phone: string | null;
  birth_date: string | null;
}

export const AddPatientDialog: React.FC<AddPatientDialogProps> = ({
  doctorId = '',
  onPatientAdded,
  children,
  variant = 'dialog',
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  clinicId,
  allowDoctorSelection = false,
}) => {
  // Doctor picker (reception use): "all" links the patient to the whole clinic team.
  const [clinicDoctors, setClinicDoctors] = useState<{ user_id: string; full_name: string }[]>([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(doctorId || 'all');
  const [resolvedClinicId, setResolvedClinicId] = useState<string | undefined>(clinicId);

  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = controlledOpen ?? internalOpen;
  const setOpen = (v: boolean) => {
    if (isControlled) controlledOnOpenChange?.(v);
    else setInternalOpen(v);
  };
  const isSheet = variant === 'sheet';
  const Root: any = isSheet ? Sheet : Dialog;
  const Content: any = isSheet ? SheetContent : DialogContent;
  const Header: any = isSheet ? SheetHeader : DialogHeader;
  const Title: any = isSheet ? SheetTitle : DialogTitle;
  const Description: any = isSheet ? SheetDescription : DialogDescription;
  const Trigger: any = isSheet ? SheetTrigger : DialogTrigger;
  const [loading, setLoading] = useState(false);
  const [referral, setReferral] = useState<ReferralValue>(emptyReferral);
  const [formData, setFormData] = useState({
    firstName: '',
    middleName: '',
    lastName: '',
    patientName: '',
    patientEmail: '',
    phone: '',
    birthDate: '',
    gender: '',
    languageCode: 'en',
    address: '',
    occupation: '',
    medicalConditions: [] as string[],
    allergies: [] as string[],
    leadSource: '',
    referrerName: '',
    clinicPatientId: '',
    promoConsent: true,
    txnConsent: true,
  });
  const [customValues, setCustomValues] = useState<Record<string, any>>({});
  const { data: customFields = [] } = usePatientCustomFields(clinicId);
  const [newCondition, setNewCondition] = useState('');
  const [newAllergy, setNewAllergy] = useState('');
  const [duplicateMatches, setDuplicateMatches] = useState<DuplicateMatch[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);
  const [duplicateCheckError, setDuplicateCheckError] = useState(false);
  const [forceCreate, setForceCreate] = useState(false);
  const [familyOf, setFamilyOf] = useState<{ id: string; name: string; relation: string } | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const { toast } = useToast();

  // Registration month — informational, always the current month for a new record.
  const registrationMonth = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' });


  // Resolve clinicId if not provided (e.g. staff portal / reception)
  useEffect(() => {
    if (clinicId) {
      setResolvedClinicId(clinicId);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data?.user) return;
      const cid = await resolveClinicId(data.user.id);
      if (!cancelled && cid) setResolvedClinicId(cid);
    })();
    return () => { cancelled = true; };
  }, [clinicId]);

  const activeClinicId = resolvedClinicId || clinicId;
  const { requirePatientDob, dobPolicyLoading, dobPolicyError } = usePatientDobRequirement(activeClinicId);

  // Load every active doctor of the clinic when reception may pick one.
  useEffect(() => {
    if (!activeClinicId || !open) return;
    let cancelled = false;
    (async () => {
      const data = await loadClinicDoctors(activeClinicId, true);
      if (!cancelled) {
        setClinicDoctors(
          ((data as any[]) || [])
            .filter((d) => d.user_id)
            .map((d) => ({ user_id: d.user_id as string, full_name: (d.full_name as string) || 'Doctor' })),
        );
      }
    })();
    return () => { cancelled = true; };
  }, [allowDoctorSelection, activeClinicId, open]);

  // Effective ids sent to invite-patient. "all" → clinic-wide linking.
  const effectiveDoctorId =
    allowDoctorSelection && selectedDoctorId === 'all'
      ? undefined
      : (selectedDoctorId && selectedDoctorId !== 'all' ? selectedDoctorId : (doctorId || undefined));
  const consentDoctorId = (effectiveDoctorId && effectiveDoctorId !== 'all')
    ? effectiveDoctorId
    : (doctorId || clinicDoctors[0]?.user_id || null);



  // Debounced duplicate check
  const checkForDuplicates = useCallback(async (name: string, phone: string, birthDate: string) => {
    if (!phone && !(name && birthDate)) {
      setDuplicateMatches([]);
      return;
    }
    
    if (phone && !validatePhone(phone).valid && !(name && birthDate)) {
      setDuplicateMatches([]);
      return;
    }

    // AT-8: practice still loading — wait instead of flagging an error.
    if (!activeClinicId && !effectiveDoctorId) { setDuplicateMatches([]); return; }
    setCheckingDuplicates(true);
    setDuplicateCheckError(false);
    try {
      const { data, error } = await supabase.rpc('check_practice_patient_duplicate', {
        p_name: name || '',
        p_phone: normalizePhone(phone),
        p_birth_date: birthDate || null,
        p_clinic_id: activeClinicId || null,
        p_doctor_id: effectiveDoctorId || null,
      });
      if (error) throw error;
      
      if (!error && data && data.length > 0) {
        setDuplicateMatches(data as DuplicateMatch[]);
      } else {
        setDuplicateMatches([]);
      }
    } catch {
      setDuplicateMatches([]);
      setDuplicateCheckError(true);
    } finally {
      setCheckingDuplicates(false);
    }
  }, [activeClinicId, effectiveDoctorId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!open) return;
      checkForDuplicates(formData.patientName, formData.phone, formData.birthDate);
      setForceCreate(false);
    }, 500);
    return () => clearTimeout(timer);
  }, [open, formData.patientName, formData.phone, formData.birthDate, checkForDuplicates]);

  const handleLinkExisting = async (patientId: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: formData.patientName,
          patientEmail: formData.patientEmail || null,
          phone: normalizePhone(formData.phone) || null,
          birthDate: formData.birthDate || null,
          gender: formData.gender || null,
          medicalConditions: formData.medicalConditions,
          allergies: formData.allergies,
          doctorId: effectiveDoctorId,
          clinicId: activeClinicId,
          linkExistingPatientId: patientId,
        }
      });

      if (error) throw new Error(await fnErrorMessage(error, 'Failed to link patient'));
      if (!data?.success) throw new Error(data?.error || 'Failed to link patient');

      toast({
        title: '✅ Patient Linked',
        description: `Existing patient has been added to your practice.`,
      });

      resetForm();
      setOpen(false);
      onPatientAdded(patientId);
    } catch (error) {
      toast({
        title: '❌ Error',
        description: error instanceof Error ? error.message : 'Failed to link patient',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkingDuplicates || duplicateCheckError) {
      toast({ title: 'Patient check required', description: 'Please retry the practice patient check before adding a patient.', variant: 'destructive' });
      return;
    }
    
    if (!formData.firstName.trim() || !formData.lastName.trim()) {
      toast({ title: "Error", description: "First name and last name are required", variant: "destructive" });
      return;
    }

    const phoneCheck = validatePhone(formData.phone);
    if (!phoneCheck.valid) {
      toast({ title: "Error", description: phoneCheck.error || "Invalid phone number", variant: "destructive" });
      return;
    }
    const normalizedPhone = phoneCheck.normalized;
    if (dobPolicyLoading || dobPolicyError) {
      toast({ title: 'Clinic settings unavailable. Please try again.', variant: 'destructive' });
      return;
    }
    if (requirePatientDob && !formData.birthDate) {
      toast({ title: 'Date of birth or age is required', variant: 'destructive' });
      return;
    }

    if (!formData.gender) {
      toast({ title: "Error", description: "Gender is required", variant: "destructive" });
      return;
    }

    if (formData.patientEmail?.trim()) {
      const cleanEmail = formData.patientEmail.trim().toLowerCase();
      try {
        const { data: emailCheck } = await (supabase.rpc as any)('check_email_available', {
          p_email: cleanEmail,
        });
        if (emailCheck && !emailCheck.available) {
          toast({
            title: 'Email Already Registered',
            description: emailCheck.reason || 'An account with this email already exists. Every individual must have their own unique email ID.',
            variant: 'destructive',
          });
          return;
        }
      } catch (err) {
        console.warn('Email check error in patient dialog:', err);
      }
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('invite-patient', {
        body: {
          patientName: formData.patientName,
          patientEmail: formData.patientEmail || null,
          phone: normalizedPhone,
          birthDate: formData.birthDate || null,
          gender: formData.gender || null,
          medicalConditions: formData.medicalConditions,
          allergies: formData.allergies,
          languageCode: formData.languageCode || null,

          doctorId: effectiveDoctorId,
          clinicId: activeClinicId,
          forceCreate: forceCreate,
        }
      });

      if (error) throw new Error(await fnErrorMessage(error, 'Failed to add patient'));
      
      if (data?.duplicateFound && !forceCreate) {
        setDuplicateMatches(data.matches || []);
        toast({
          title: '⚠️ Possible Duplicate',
          description: data.message || 'A similar patient already exists. Please review.',
        });
        setLoading(false);
        return;
      }

      if (!data?.success) throw new Error(data?.error || 'Failed to add patient');

      const newPatientId: string | undefined = data.userId;

      // Registry extras that invite-patient does not handle (best-effort)
      if (newPatientId) {
        try {
          await supabase
            .from('profiles')
            .update({
              ...(formData.address ? { address_line1: formData.address } : {}),
              ...(formData.occupation ? { occupation: formData.occupation } : {}),
              ...(formData.clinicPatientId ? { clinic_patient_id: formData.clinicPatientId.trim() } : {}),
              ...(formData.referrerName ? { reference: formData.referrerName.trim() } : {}),
              ...(formData.languageCode
                ? { language_code: formData.languageCode, preferred_language: formData.languageCode }
                : {}),
            } as any)
            .eq('id', newPatientId);

          if (formData.clinicPatientId) {
            const relQuery = supabase
              .from('clinic_patient_relationships')
              .update({ clinic_patient_id: formData.clinicPatientId.trim() } as any)
              .eq('patient_id', newPatientId);
            if (activeClinicId) relQuery.eq('clinic_id', activeClinicId);
            await relQuery;
          }
        } catch (e) { console.warn('Failed to save registry extras', e); }
      }

      // Clinic-specific custom fields (best-effort)
      if (newPatientId && customFields.length) {
        try {
          await savePatientCustomFieldValues(newPatientId, customValues, customFields);
        } catch (e) { console.warn('Failed to save custom fields', e); }
      }

      // Capture lead source / referrer (best-effort)

      if (newPatientId && activeClinicId && (formData.leadSource || formData.referrerName || hasReferral(referral))) {
        try {
          await saveClinicPatientReferral({
            clinicId: activeClinicId,
            patientId: newPatientId,
            value: { ...referral, externalDoctorName: referral.externalDoctorName || (!referral.referredByPatientId && !referral.referredByDoctorId ? formData.referrerName || null : null) },
            leadSource: formData.leadSource || null,
          });
        } catch (e) { console.warn('Failed to record referral', e); }
      }

      // Capture promo / transactional consent (best-effort)
      if (newPatientId) {
        try {
          const now = new Date().toISOString();
          const validDocId = (consentDoctorId && consentDoctorId !== 'all') ? consentDoctorId : null;
          await supabase.from('patient_marketing_consent').insert([
            { patient_id: newPatientId, doctor_id: validDocId, consent_type: 'promotional', consent_given: !!formData.promoConsent, consent_date: now },
            { patient_id: newPatientId, doctor_id: validDocId, consent_type: 'transactional', consent_given: !!formData.txnConsent, consent_date: now },
          ] as any);
        } catch (e) { console.warn('Failed to record consent', e); }
      }

      // Family member sharing a phone: link to the existing patient (best-effort)
      if (newPatientId && familyOf) {
        try {
          await supabase.from('patient_family_members').insert({
            primary_patient_id: familyOf.id,
            related_patient_id: newPatientId,
            relationship: familyOf.relation,
            clinic_id: activeClinicId || null,
          } as any);
        } catch (e) { console.warn('Failed to link family member', e); }
      }


      let toastTitle = "✅ Success";
      let toastDescription = "";

      if (data.message?.includes('already in your practice')) {
        toastTitle = "👥 Already Connected";
        toastDescription = `Patient ${formData.patientName} is already in your practice.`;
      } else if (data.isNewUser) {
        toastTitle = "✅ New Patient Created";
        toastDescription = `${formData.patientName} has been created and added to your practice.`;
      } else if (data.isExisting) {
        toastTitle = "✅ Patient Linked";
        toastDescription = `${formData.patientName} (existing user) has been added to your practice.`;
      } else {
        toastDescription = `Patient ${formData.patientName} has been added successfully.`;
      }

      toast({ title: toastTitle, description: toastDescription });
      resetForm();
      setOpen(false);
      onPatientAdded(data.userId);
    } catch (error) {
      console.error('Error adding patient:', error);
      let errorMessage = "Failed to add patient. Please try again.";
      let errorTitle = "❌ Error";
      
      if (error instanceof Error) {
        if (error.message.includes('PHONE_CONFLICT')) {
          errorTitle = "⚠️ Duplicate patient detected";
          errorMessage = "This phone would collide with an existing patient sharing the same name, DOB and gender. The conflict has been queued for admin review (Merge Patients → Phone Conflicts).";
        } else if (error.message.includes('duplicate key') && error.message.includes('phone')) {
          errorTitle = "⚠️ Duplicate Phone";
          errorMessage = `A patient with this phone number already exists.`;
        } else if (error.message.includes('duplicate key') && error.message.includes('email')) {
          errorTitle = "⚠️ Duplicate Email";
          errorMessage = `A patient with this email already exists.`;
        } else {
          errorMessage = error.message;
        }
      }
      
      toast({ title: errorTitle, description: errorMessage, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ firstName: '', middleName: '', lastName: '', patientName: '', patientEmail: '', phone: '', birthDate: '', gender: '', languageCode: 'en', address: '', occupation: '', clinicPatientId: '', medicalConditions: [], allergies: [], leadSource: '', referrerName: '', promoConsent: true, txnConsent: true });
    setReferral(emptyReferral);
    setCustomValues({});

    setNewCondition('');
    setNewAllergy('');
    setDuplicateMatches([]);
    setFamilyOf(null);
    setForceCreate(false);
    setPhoneTouched(false);
  };

  const addCondition = () => {
    if (newCondition.trim() && !formData.medicalConditions.includes(newCondition.trim())) {
      setFormData(prev => ({ ...prev, medicalConditions: [...prev.medicalConditions, newCondition.trim()] }));
      setNewCondition('');
    }
  };

  const removeCondition = (condition: string) => {
    setFormData(prev => ({ ...prev, medicalConditions: prev.medicalConditions.filter(c => c !== condition) }));
  };

  const addAllergy = () => {
    if (newAllergy.trim() && !formData.allergies.includes(newAllergy.trim())) {
      setFormData(prev => ({ ...prev, allergies: [...prev.allergies, newAllergy.trim()] }));
      setNewAllergy('');
    }
  };

  const removeAllergy = (allergy: string) => {
    setFormData(prev => ({ ...prev, allergies: prev.allergies.filter(a => a !== allergy) }));
  };

  return (
    <Root open={open} onOpenChange={(v: boolean) => { setOpen(v); if (!v) resetForm(); }}>
      {!isControlled && (
        <Trigger asChild>
          {children || (
            <Button className="flex items-center gap-2 bg-primary hover:bg-primary/90 shadow-sm">
              <UserPlus className="w-4 h-4" />
              Add Patient
            </Button>
          )}
        </Trigger>
      )}
      <Content
        {...(isSheet ? { side: 'right' as const } : {})}
        className={isSheet
          ? 'w-full sm:max-w-xl p-6 overflow-hidden flex flex-col'
          : 'sm:max-w-[560px] max-h-[85vh] overflow-hidden flex flex-col'}
      >
        <Header className="pb-2 space-y-1">
          <Title className="flex items-center gap-2 text-base">
            <UserCheck className="w-4 h-4 text-primary" />
            Add New Patient
          </Title>
          <Description className="text-xs text-muted-foreground">
            Add patient to your practice. New patients receive login credentials via email.
          </Description>
        </Header>

        <div className="overflow-y-auto flex-1 px-1 -mx-1">
          <form autoComplete="off" onSubmit={handleSubmit} className="space-y-3">
            {/* Doctor assignment (reception) */}
            {allowDoctorSelection && (
              <div className="space-y-1">
                <Label className="text-xs flex items-center gap-1">
                  <Stethoscope className="w-3 h-3" /> Assign to doctor
                </Label>
                <Select value={selectedDoctorId} onValueChange={setSelectedDoctorId}>
                  <SelectTrigger className="h-9 text-sm">
                    <SelectValue placeholder="Select doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All doctors (whole clinic team)</SelectItem>
                    {clinicDoctors.map((d) => (
                      <SelectItem key={d.user_id} value={d.user_id}>{d.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Duplicate Warning Banner */}
            {duplicateCheckError && (
              <div className="space-y-2 text-sm text-destructive" role="alert">
                <p>Couldn't check for existing patients right now. You can still add this patient, or try again.</p>
                <Button type="button" variant="outline" size="sm" onClick={() => checkForDuplicates(formData.patientName, formData.phone, formData.birthDate)}>Try again</Button>
              </div>
            )}

            {familyOf && (
              <div className="p-2.5 bg-accent border border-border rounded-lg flex items-center justify-between gap-2">
                <div className="min-w-0 text-xs">
                  <p className="font-medium truncate">Family member of {familyOf.name} (shares phone)</p>
                  <p className="text-[10px] text-muted-foreground">Gets own Patient ID. Phone saved as guardian contact.</p>
                </div>
                <select
                  className="h-7 text-xs border border-input rounded-md bg-background px-1"
                  value={familyOf.relation}
                  onChange={(e) => setFamilyOf({ ...familyOf, relation: e.target.value })}
                >
                  {['child', 'parent', 'spouse', 'sibling', 'other'].map((r) => (
                    <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>
                  ))}
                </select>
                <Button type="button" variant="ghost" size="sm" className="h-6 px-1" onClick={() => { setFamilyOf(null); setForceCreate(false); }}>
                  <X className="w-3 h-3" />
                </Button>
              </div>
            )}

            {duplicateMatches.length > 0 && !forceCreate && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                  <span className="text-xs font-semibold text-amber-900">Possible duplicate patient found</span>
                </div>
                {duplicateMatches.map((match) => {
                  const level = classifyMatch(
                    { name: formData.patientName, birthDate: formData.birthDate || null },
                    { full_name: match.full_name, birth_date: match.birth_date },
                  );
                  const badge = level === 'same_person' ? 'Same person' : level === 'probably_same' ? 'Probably same — check DOB' : 'Different person — family member?';
                  return (
                  <div key={match.id} className="flex items-center justify-between gap-2 p-2 bg-white rounded border border-amber-100">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{match.full_name}</p>
                      <p className="text-[10px] text-muted-foreground truncate">
                        {match.phone && `📞 ${match.phone}`}
                        {match.birth_date && ` • 🎂 ${match.birth_date}`}
                      </p>
                      <p className="text-[10px] font-medium text-amber-800">{badge}</p>
                    </div>
                    <div className="flex flex-col gap-1 flex-shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 text-[10px] px-2 border-primary text-primary"
                        onClick={() => handleLinkExisting(match.id)}
                        disabled={loading}
                      >
                        <Link className="w-3 h-3 mr-1" />
                        Link
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-6 text-[10px] px-2"
                        onClick={() => { setFamilyOf({ id: match.id, name: match.full_name, relation: 'child' }); setForceCreate(true); }}
                        disabled={loading}
                      >
                        Family member
                      </Button>
                    </div>
                  </div>
                  );
                })}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="w-full h-6 text-[10px] text-muted-foreground"
                  onClick={() => setForceCreate(true)}
                >
                  Not a duplicate — create new patient anyway
                </Button>
              </div>
            )}

            {/* Basic Information Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-0.5 bg-primary/10 rounded">
                  <User className="w-3 h-3 text-primary" />
                </div>
                <h3 className="text-xs font-semibold text-foreground">Basic Information</h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="firstName" className="text-xs font-medium">
                      First Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="firstName"
                      value={formData.firstName}
                      onChange={(e) => {
                        const firstName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          firstName,
                          patientName: composePatientFullName({
                            firstName,
                            middleName: prev.middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      placeholder="First name"
                      className="h-8 text-xs"
                      autoComplete="given-name"
                      required
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="middleName" className="text-xs font-medium">
                      Middle Name
                    </Label>
                    <Input
                      id="middleName"
                      value={formData.middleName}
                      onChange={(e) => {
                        const middleName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          middleName,
                          patientName: composePatientFullName({
                            firstName: prev.firstName,
                            middleName,
                            lastName: prev.lastName,
                          }),
                        }));
                      }}
                      placeholder="Optional"
                      className="h-8 text-xs"
                      autoComplete="additional-name"
                    />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <Label htmlFor="lastName" className="text-xs font-medium">
                      Last Name <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="lastName"
                      value={formData.lastName}
                      onChange={(e) => {
                        const lastName = e.target.value;
                        setFormData(prev => ({
                          ...prev,
                          lastName,
                          patientName: composePatientFullName({
                            firstName: prev.firstName,
                            middleName: prev.middleName,
                            lastName,
                          }),
                        }));
                      }}
                      placeholder="Last name"
                      className="h-8 text-xs"
                      autoComplete="family-name"
                      required
                    />
                  </div>
                </div>
              
                <div className="space-y-1 min-w-0">
                  <Label htmlFor="patientEmail" className="text-xs font-medium">
                    Email
                  </Label>
                  <Input
                    id="patientEmail"
                    type="email"
                    value={formData.patientEmail}
                    onChange={(e) => setFormData(prev => ({ ...prev, patientEmail: e.target.value }))}
                    placeholder="Email address"
                    className="h-8 text-xs"
                  />
                </div>
                
                <div className="space-y-1 min-w-0">
                  <Label htmlFor="phone" className="text-xs font-medium">
                    Phone <span className="text-destructive">*</span>
                  </Label>
                  <div>
                    <PhoneInput
                      id="phone"
                      value={formData.phone}
                      onChange={(value) =>
                        setFormData(prev => ({ ...prev, phone: value }))
                      }
                      onBlur={() => setPhoneTouched(true)}
                      className="h-8 text-xs"
                      required
                    />
                  </div>
                  {phoneTouched && formData.phone && !validatePhone(formData.phone).valid && (
                    <p className="text-[10px] text-destructive">{validatePhone(formData.phone).error}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="gender" className="text-xs font-medium">
                    Gender <span className="text-destructive">*</span>
                  </Label>
                  <select
                    id="gender"
                    value={formData.gender}
                    onChange={(e) => setFormData(prev => ({ ...prev, gender: e.target.value }))}
                    className="w-full h-8 px-2 rounded-md border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                
                <div className="space-y-1">
                  <Label htmlFor="birthDate" className="text-xs font-medium">Date of Birth / Age {requirePatientDob ? '*' : '(Optional)'}</Label>
                  {(() => {
                    // KAN-64: India-time today; year capped to 4 digits; age <-> DOB sync.
                    const todayIst = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
                    const ageOf = (dob: string) => {
                      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return '';
                      const [ty, tm, td] = todayIst.split('-').map(Number);
                      const [y, m, d] = dob.split('-').map(Number);
                      let a = ty - y; if (tm < m || (tm === m && td < d)) a -= 1;
                      return a >= 0 && a <= 120 ? String(a) : '';
                    };
                    return (
                      <div className="flex gap-2">
                        <Input
                          id="birthDate"
                          type="date"
                          min="1900-01-01"
                          max={todayIst}
                          value={formData.birthDate}
                          onChange={(e) => {
                            const v = e.target.value;
                            const yr = v.split('-')[0] || '';
                            if (yr.length > 4) return;
                            if (v && v > todayIst) return;
                            setFormData(prev => ({ ...prev, birthDate: v }));
                          }}
                          className="h-8 text-xs flex-1"
                        />
                        <Input
                          aria-label="Age in years"
                          inputMode="numeric"
                          placeholder="Age"
                          value={ageOf(formData.birthDate)}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 3);
                            const n = Number(digits);
                            if (!digits) { setFormData(prev => ({ ...prev, birthDate: '' })); return; }
                            if (n > 120) return;
                            const y = Number(todayIst.slice(0, 4)) - n;
                            setFormData(prev => ({ ...prev, birthDate: `${y}-01-01` }));
                          }}
                          className="h-8 text-xs w-16"
                        />
                      </div>
                    );
                  })()}
                  {formData.birthDate && (
                    <p className="text-[10px] text-muted-foreground">
                      {formData.birthDate.split('-').reverse().join('-')}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="language" className="text-xs font-medium">Language</Label>
                  <select
                    id="language"
                    value={formData.languageCode}
                    onChange={(e) => setFormData(prev => ({ ...prev, languageCode: e.target.value }))}
                    className="w-full h-8 px-2 rounded-md border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.label}</option>)}
                  </select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="occupation" className="text-xs font-medium">Occupation</Label>
                  <Input
                    id="occupation"
                    value={formData.occupation}
                    onChange={(e) => setFormData(prev => ({ ...prev, occupation: e.target.value }))}
                    placeholder="e.g. Teacher"
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="address" className="text-xs font-medium">Address</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData(prev => ({ ...prev, address: e.target.value }))}
                    placeholder="House / street, area, city"
                    className="h-8 text-xs"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-medium">Month</Label>
                  <Input value={registrationMonth} readOnly disabled className="h-8 text-xs" />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="clinicPatientId" className="text-xs font-medium flex items-center gap-1">
                    <IdCard className="w-3 h-3" /> Clinic Patient ID
                  </Label>
                  <Input
                    id="clinicPatientId"
                    value={formData.clinicPatientId}
                    onChange={(e) => setFormData(prev => ({ ...prev, clinicPatientId: e.target.value }))}
                    placeholder="Optional (e.g. MRN-1002)"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            <PatientCustomFieldsSection
              fields={customFields}
              values={customValues}
              onChange={(id, value) => setCustomValues(prev => ({ ...prev, [id]: value }))}
            />


            {/* Lead Source & Communication Consent */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-0.5 bg-primary/10 rounded">
                  <Megaphone className="w-3 h-3 text-primary" />
                </div>
                <h3 className="text-xs font-semibold text-foreground">How did they find us?</h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="leadSource" className="text-xs font-medium">Lead Source</Label>
                  <select
                    id="leadSource"
                    value={formData.leadSource}
                    onChange={(e) => setFormData(prev => ({ ...prev, leadSource: e.target.value }))}
                    className="w-full h-8 px-2 rounded-md border border-input bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select source</option>
                    {LEAD_SOURCES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <ReferralFields clinicId={activeClinicId} doctors={clinicDoctors} value={referral} onChange={setReferral} />
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.promoConsent}
                    onChange={(e) => setFormData(prev => ({ ...prev, promoConsent: e.target.checked }))}
                    className="h-3.5 w-3.5 rounded border-input"
                  />
                  <span>Promotional SMS/Email</span>
                </label>
                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.txnConsent}
                    onChange={(e) => setFormData(prev => ({ ...prev, txnConsent: e.target.checked }))}
                    className="h-3.5 w-3.5 rounded border-input"
                  />
                  <span>Transactional SMS/Email</span>
                </label>
              </div>
            </div>

            {/* Medical History Section */}
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-0.5 bg-category-medicine/10 rounded">
                  <Stethoscope className="w-3 h-3 text-category-medicine" />
                </div>
                <h3 className="text-xs font-semibold text-foreground">Medical History (Optional)</h3>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Medical Conditions</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={newCondition}
                    onChange={(e) => setNewCondition(e.target.value)}
                    placeholder="Add condition"
                    className="h-7 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        addCondition();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      addCondition();
                    }}
                    className="h-7 px-2"
                  >
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
                {formData.medicalConditions.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-1.5 bg-muted/30 rounded">
                    {formData.medicalConditions.map((condition) => (
                      <Badge key={condition} variant="secondary" className="flex items-center gap-0.5 px-1.5 py-0 text-[10px] h-5">
                        {condition}
                        <X className="w-2.5 h-2.5 cursor-pointer hover:text-destructive" onClick={() => removeCondition(condition)} />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Allergies</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={newAllergy}
                    onChange={(e) => setNewAllergy(e.target.value)}
                    placeholder="Add allergy"
                    className="h-7 text-xs"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        addAllergy();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      addAllergy();
                    }}
                    className="h-7 px-2"
                  >
                    <Plus className="w-3 h-3" />
                  </Button>
                </div>
                {formData.allergies.length > 0 && (
                  <div className="flex flex-wrap gap-1 p-1.5 bg-destructive/5 rounded border border-destructive/20">
                    {formData.allergies.map((allergy) => (
                      <Badge key={allergy} variant="destructive" className="flex items-center gap-0.5 px-1.5 py-0 text-[10px] h-5">
                        {allergy}
                        <X className="w-2.5 h-2.5 cursor-pointer hover:text-destructive-foreground" onClick={() => removeAllergy(allergy)} />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </form>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t bg-background">
          <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)} className="h-7 text-xs">
            Cancel
          </Button>
          <Button 
            size="sm"
            onClick={handleSubmit}
            disabled={loading || checkingDuplicates || !formData.firstName.trim() || !formData.lastName.trim() || (!formData.patientEmail && !formData.phone) || !formData.gender}
            className="bg-primary hover:bg-primary/90 h-7 text-xs"
          >
            {loading ? (
              <>
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <UserCheck className="w-3 h-3 mr-1" />
                Add Patient
              </>
            )}
          </Button>
        </div>
      </Content>
    </Root>
  );
};
