import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MasterBulkImportButton } from '@/components/bulk-upload';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { OnboardingProgress } from '../components/staff-onboarding/OnboardingProgress';
import { StepDoctorAccount } from '../components/doctor-onboarding/StepDoctorAccount';
import { StepDoctorBranch } from '../components/doctor-onboarding/StepDoctorBranch';
import { StepDoctorSchedule } from '../components/doctor-onboarding/StepDoctorSchedule';
import { StepDoctorConsultation } from '../components/doctor-onboarding/StepDoctorConsultation';
import { StepDoctorPayroll } from '../components/doctor-onboarding/StepDoctorPayroll';
import { StepDoctorReview } from '../components/doctor-onboarding/StepDoctorReview';
import { DOCTOR_STEPS, INITIAL_DOCTOR_FORM, type DoctorOnboardingFormData } from '../components/doctor-onboarding/types';
import { uploadPendingCredentials } from '@/components/credentials/PendingCredentialsPicker';

export default function DoctorOnboarding() {
  const { clinicId } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<DoctorOnboardingFormData>(INITIAL_DOCTOR_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);

  useEffect(() => {
    setActions(null);
    return () => clearActions();
  }, []);

  const { data: branches = [] } = useQuery({
    queryKey: ['clinic-branches-onboarding', clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('clinic_branches')
        .select('id, branch_name, branch_code')
        .eq('clinic_id', clinicId)
        .eq('is_active', true)
        .order('branch_name');
      if (error) throw error;
      return data || [];
    },
    enabled: !!clinicId,
  });

  useEffect(() => {
    if (branches.length === 1 && !formData.branch_id) {
      setFormData(prev => ({ ...prev, branch_id: branches[0].id }));
    }
  }, [branches]);

  const updateFormData = (updates: Partial<DoctorOnboardingFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const canProceed = useMemo(() => {
    switch (currentStep) {
      case 1: return formData.full_name.trim() && formData.email.trim() && formData.medical_license_number.trim();
      case 2: return !!formData.branch_id;
      case 3: return true;
      case 4: return true;
      case 5: return true;
      case 6: return true;
      default: return false;
    }
  }, [currentStep, formData]);

  const handleNext = async () => {
    if (currentStep === 1) {
      const cleanEmail = formData.email.trim().toLowerCase();
      try {
        const { data: checkRes } = await (supabase.rpc as any)('check_email_available', {
          p_email: cleanEmail,
        });
        if (checkRes && !checkRes.available) {
          toast.error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
          return;
        }
      } catch (err: any) {
        console.warn('Email check error:', err);
      }
    }
    if (currentStep < DOCTOR_STEPS.length) setCurrentStep(currentStep + 1);
  };
  const handleBack = () => { if (currentStep > 1) setCurrentStep(currentStep - 1); };

  const handleSubmit = async () => {
    if (!clinicId) return;
    setIsSubmitting(true);

    try {
      const cleanEmail = formData.email.trim().toLowerCase();
      const { data: checkRes } = await (supabase.rpc as any)('check_email_available', {
        p_email: cleanEmail,
      });
      if (checkRes && !checkRes.available) {
        toast.error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
        setIsSubmitting(false);
        return;
      }

      // 1. Create doctor account via edge function
      const response = await supabase.functions.invoke('register-clinic-doctor', {
        body: {
          clinic_id: clinicId,
          email: cleanEmail,
          full_name: formData.full_name.trim(),
          phone: formData.phone || null,
          medical_license_number: formData.medical_license_number.trim(),
          specialization: formData.specialization
            ? formData.specialization.split(',').map(s => s.trim()).filter(Boolean)
            : [],
        },
      });

      if (response.error) throw new Error(response.error.message);
      const result = response.data;
      if (!result?.success) throw new Error(result?.error || 'Failed to create doctor account');

      const doctorUserId = result.doctor.id;
      toast.success('Doctor account created');

      if (result.temporary_password) {
        setCreatedCredentials({ email: formData.email, password: result.temporary_password });
      }

      // 2. Get the doctor_profile id for schedule insertion
      const { data: doctorProfile } = await supabase
        .from('doctor_profiles')
        .select('id')
        .eq('user_id', doctorUserId)
        .eq('clinic_id', clinicId)
        .maybeSingle();

      // 3. Persist professional details + default branch
      if (doctorProfile) {
        const profileUpdates: {
          default_branch_id?: string;
          years_of_experience?: number;
          credentials?: string[];
          license_expires_at?: string;
          license_notes?: string;
        } = {};

        if (formData.license_expires_at) profileUpdates.license_expires_at = formData.license_expires_at;
        if (formData.license_authority) profileUpdates.license_notes = `Issuing authority: ${formData.license_authority}`;


        if (formData.is_default_branch && formData.branch_id) {
          profileUpdates.default_branch_id = formData.branch_id;
        }

        const years = parseInt(formData.years_of_experience, 10);
        if (!Number.isNaN(years)) profileUpdates.years_of_experience = years;

        const creds = (formData.credentials || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        if (creds.length > 0) profileUpdates.credentials = creds;

        if (Object.keys(profileUpdates).length > 0) {
          const { error: profileUpdateError } = await supabase
            .from('doctor_profiles')
            .update(profileUpdates)
            .eq('id', doctorProfile.id);
          if (profileUpdateError) {
            console.error('Failed to save professional details', profileUpdateError);
            toast.error('Doctor created, but experience/credentials could not be saved');
          }

          // Sync to profiles table for user_id to ensure complete data parity across portals
          if (doctorUserId) {
            try {
              const userProfilePayload: Record<string, any> = {};
              if (!Number.isNaN(years)) userProfilePayload.years_of_experience = years;
              if (creds.length > 0) userProfilePayload.credentials = creds;
              if (Object.keys(userProfilePayload).length > 0) {
                await supabase.from('profiles').update(userProfilePayload as any).eq('id', doctorUserId);
              }
            } catch (pErr) {
              console.warn('Non-fatal profiles sync error:', pErr);
            }
          }
        }
      }


      // 3b. Upload staged licence / certificate copies
      if (doctorProfile && formData.pending_credentials.length > 0) {
        const failed = await uploadPendingCredentials({
          clinicId,
          subjectType: 'doctor',
          subjectId: doctorProfile.id,
          drafts: formData.pending_credentials,
        });
        if (failed > 0) toast.error(`${failed} document(s) could not be uploaded`);
        else toast.success('Credential documents uploaded');
      }

      // 4. Create branch schedules
      const enabledEntries = formData.roster_entries.filter(e => e.enabled);
      if (doctorProfile && enabledEntries.length > 0 && formData.branch_id) {
        const scheduleRecords = enabledEntries.map(entry => ({
          clinic_id: clinicId,
          doctor_id: doctorProfile.id,
          branch_id: formData.branch_id,
          day_of_week: entry.day_of_week,
          start_time: entry.start_time,
          end_time: entry.end_time,
          is_active: true,
        }));

        const { error: schedError } = await supabase
          .from('doctor_branch_schedules')
          .insert(scheduleRecords);

        if (schedError) {
          console.error('Schedule error:', schedError);
          toast.error('Schedule setup failed: ' + schedError.message);
        } else {
          toast.success('Weekly schedule configured');
        }
      }

      // 5. Create payroll record if data provided
      if (formData.base_salary || formData.employee_code || formData.department) {
        const bankDetails = formData.bank_account_number ? {
          account_number: formData.bank_account_number,
          ifsc: formData.bank_ifsc,
          bank_name: formData.bank_name,
        } : null;

        const { error: hrError } = await supabase
          .from('staff_members')
          .insert({
            clinic_id: clinicId,
            full_name: formData.full_name.trim(),
            email: formData.email.trim(),
            phone: formData.phone || null,
            role: 'doctor',
            department: formData.department || null,
            employment_type: formData.employment_type,
            salary_type: formData.salary_type,
            base_salary: formData.base_salary ? parseFloat(formData.base_salary) : null,
            date_of_joining: formData.date_of_joining || null,
            employee_code: formData.employee_code || null,
            bank_details: bankDetails,
          });

        if (hrError) {
          console.error('HR record error:', hrError);
          toast.error('HR record failed: ' + hrError.message);
        } else {
          toast.success('HR payroll record created');
        }
      }

      // Invalidate caches
      queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
      queryClient.invalidateQueries({ queryKey: ['hr-staff-members'] });
      queryClient.invalidateQueries({ queryKey: ['doctor-branch-schedules'] });

      toast.success('🎉 Doctor onboarding complete!');
    } catch (error: any) {
      console.error('Onboarding error:', error);
      toast.error(error.message || 'Onboarding failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1: return <StepDoctorAccount formData={formData} updateFormData={updateFormData} />;
      case 2: return <StepDoctorBranch formData={formData} updateFormData={updateFormData} branches={branches} />;
      case 3: return <StepDoctorSchedule formData={formData} updateFormData={updateFormData} branches={branches} />;
      case 4: return <StepDoctorConsultation formData={formData} updateFormData={updateFormData} />;
      case 5: return <StepDoctorPayroll formData={formData} updateFormData={updateFormData} />;
      case 6: return <StepDoctorReview formData={formData} branches={branches} credentials={createdCredentials} isSubmitting={isSubmitting} />;
      default: return null;
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Onboard one doctor with the wizard, or import a filled Doctor Profiles sheet for a batch.
        </p>
        <MasterBulkImportButton
          entity="doctor_profile"
          clinicId={clinicId}
          onComplete={() => {
            queryClient.invalidateQueries({ queryKey: ['clinic-doctors'] });
            queryClient.invalidateQueries({ queryKey: ['unified-doctors'] });
          }}
          label="Bulk Import Doctors"
        />
      </div>

      <OnboardingProgress steps={DOCTOR_STEPS} currentStep={currentStep} onStepClick={(step) => step < currentStep && setCurrentStep(step)} />

      <div className="min-h-[400px]">
        {renderStep()}
      </div>

      {!createdCredentials && (
        <div className="flex justify-between pt-4 border-t">
          <button
            onClick={handleBack}
            disabled={currentStep === 1}
            className={cn(
              'px-6 py-2 rounded-md text-sm font-medium transition-colors',
              currentStep === 1 ? 'text-muted-foreground cursor-not-allowed' : 'bg-muted hover:bg-muted/80 text-foreground'
            )}
          >
            Back
          </button>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/clinic-admin/users-hub?tab=doctors')}
              className="px-6 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            {currentStep < DOCTOR_STEPS.length ? (
              <button
                onClick={handleNext}
                disabled={!canProceed}
                className={cn(
                  'px-6 py-2 rounded-md text-sm font-medium transition-colors',
                  canProceed ? 'bg-primary text-primary-foreground hover:bg-primary/90' : 'bg-muted text-muted-foreground cursor-not-allowed'
                )}
              >
                Next
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={isSubmitting || !canProceed}
                className={cn(
                  'px-8 py-2 rounded-md text-sm font-medium transition-colors',
                  isSubmitting ? 'bg-muted text-muted-foreground cursor-not-allowed' : 'bg-primary text-primary-foreground hover:bg-primary/90'
                )}
              >
                {isSubmitting ? 'Creating...' : 'Complete Onboarding'}
              </button>
            )}
          </div>
        </div>
      )}

      {createdCredentials && (
        <div className="flex justify-center gap-3 pt-4 border-t">
          <button
            onClick={() => {
              setFormData(INITIAL_DOCTOR_FORM);
              setCreatedCredentials(null);
              setCurrentStep(1);
            }}
            className="px-6 py-2 rounded-md text-sm font-medium bg-muted hover:bg-muted/80 text-foreground transition-colors"
          >
            Onboard Another Doctor
          </button>
          <button
            onClick={() => navigate('/clinic-admin/users-hub?tab=doctors')}
            className="px-6 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Go to Doctors List
          </button>
        </div>
      )}
    </div>
  );
}
