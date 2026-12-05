import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { useClinicAdminHeaderActions } from '../hooks/useClinicAdminHeaderActions';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { ALL_STAFF_ROLES, STAFF_ROLE_LABELS, type StaffRole } from '@/config/roleConfig';

// Step components
import { OnboardingProgress } from '../components/staff-onboarding/OnboardingProgress';
import { StepAccountDetails } from '../components/staff-onboarding/StepAccountDetails';
import { StepBranchAssignment } from '../components/staff-onboarding/StepBranchAssignment';
import { StepPayrollSetup } from '../components/staff-onboarding/StepPayrollSetup';
import { StepRosterSchedule } from '../components/staff-onboarding/StepRosterSchedule';
import { StepAttendanceDefaults } from '../components/staff-onboarding/StepAttendanceDefaults';
import { StepReview } from '../components/staff-onboarding/StepReview';
import type { OnboardingFormData, OnboardingStep } from '../components/staff-onboarding/types';

const STEPS: OnboardingStep[] = [
  { id: 1, title: 'Account', description: 'Create login', icon: 'UserPlus' },
  { id: 2, title: 'Branch', description: 'Assign location', icon: 'MapPin' },
  { id: 3, title: 'Payroll', description: 'Salary & bank', icon: 'DollarSign' },
  { id: 4, title: 'Roster', description: 'Weekly schedule', icon: 'Calendar' },
  { id: 5, title: 'Attendance', description: 'Shift defaults', icon: 'Clock' },
  { id: 6, title: 'Review', description: 'Confirm & save', icon: 'CheckCircle' },
];

const INITIAL_FORM_DATA: OnboardingFormData = {
  // Step 1 - Account
  full_name: '',
  email: '',
  phone: '',
  staff_role: 'front_desk',
  notes: '',
  // Step 2 - Branch
  branch_id: '',
  // Step 3 - Payroll
  employee_code: '',
  department: '',
  employment_type: 'full_time',
  salary_type: 'monthly',
  base_salary: '',
  date_of_joining: new Date().toISOString().split('T')[0],
  bank_account_number: '',
  bank_ifsc: '',
  bank_name: '',
  // Step 4 - Roster
  roster_entries: [],
  // Step 5 - Attendance
  standard_shift_hours: '8',
  overtime_enabled: true,
  late_threshold_minutes: '15',
};


import { staffStationRoute } from '@/shared/lib/roles/staffLanding';

export default function StaffOnboarding() {
  const { clinicId, clinic } = useClinicAdminAuth();
  const { setActions, clearActions } = useClinicAdminHeaderActions();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<OnboardingFormData>(INITIAL_FORM_DATA);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{ email: string; password: string } | null>(null);
  const [createdStaffId, setCreatedStaffId] = useState<string | null>(null);
  const [createdStaffMemberId, setCreatedStaffMemberId] = useState<string | null>(null);

  useEffect(() => {
    setActions(null);
    return () => clearActions();
  }, []);

  // Fetch branches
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

  // Auto-select first branch if only one
  useEffect(() => {
    if (branches.length === 1 && !formData.branch_id) {
      setFormData(prev => ({ ...prev, branch_id: branches[0].id }));
    }
  }, [branches]);

  const updateFormData = (updates: Partial<OnboardingFormData>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  const canProceed = useMemo(() => {
    switch (currentStep) {
      case 1: return formData.full_name.trim() && formData.email.trim() && formData.staff_role;
      case 2: return !!formData.branch_id;
      case 3: return true; // payroll is optional
      case 4: return true; // roster is optional
      case 5: return true; // attendance defaults are optional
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
    if (currentStep < STEPS.length) setCurrentStep(currentStep + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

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

      // Step 1: Create staff account via edge function
      const { data: session } = await supabase.auth.getSession();
      const response = await supabase.functions.invoke('register-branch-staff', {
        body: {
          branch_id: formData.branch_id,
          clinic_id: clinicId,
          email: cleanEmail,
          full_name: formData.full_name.trim(),
          staff_role: formData.staff_role,
          phone: formData.phone || null,
          notes: formData.notes || null,
        },
      });

      if (response.error) throw new Error(response.error.message);
      const result = response.data;
      if (!result?.success) throw new Error(result?.error || 'Failed to create staff account');

      const staffRecord = result.staff;
      setCreatedStaffId(staffRecord.id);

      setCreatedCredentials({ 
        email: formData.email, 
        password: result.temporary_password || '(Account already active — existing password retains)' 
      });

      toast.success('Staff account created');

      // Step 2: Create HR/Payroll record (staff_members)
      const validRoles = [
        'doctor', 'nurse', 'receptionist', 'technician',
        'admin', 'manager', 'other',
        'front_desk', 'paramedic', 'lab_technician',
        'pharmacist', 'billing_staff', 'branch_admin',
        'marketing', 'accountant', 'therapist', 'counsellor', 'customer_support'
      ];
      const targetRole = validRoles.includes(formData.staff_role) ? formData.staff_role : 'other';

      if (formData.base_salary || formData.employee_code || formData.department) {
        const bankDetails = formData.bank_account_number ? {
          account_number: formData.bank_account_number,
          ifsc: formData.bank_ifsc,
          bank_name: formData.bank_name,
        } : null;

        const hrPayload: any = {
          clinic_id: clinicId,
          user_id: staffRecord.user_id || null,
          full_name: formData.full_name.trim(),
          email: cleanEmail,
          phone: formData.phone || null,
          role: targetRole,
          department: formData.department || null,
          employment_type: formData.employment_type,
          salary_type: formData.salary_type,
          base_salary: formData.base_salary ? parseFloat(formData.base_salary) : null,
          date_of_joining: formData.date_of_joining || null,
          employee_code: formData.employee_code || null,
          bank_details: bankDetails,
        };

        // Check if a staff_members record already exists for this user/email in this clinic
        let existingId: string | null = null;
        if (staffRecord.user_id) {
          const { data: existingUser } = await supabase
            .from('staff_members')
            .select('id')
            .eq('clinic_id', clinicId)
            .eq('user_id', staffRecord.user_id)
            .maybeSingle();
          if (existingUser?.id) existingId = existingUser.id;
        }
        if (!existingId && cleanEmail) {
          const { data: existingEmail } = await supabase
            .from('staff_members')
            .select('id')
            .eq('clinic_id', clinicId)
            .ilike('email', cleanEmail)
            .maybeSingle();
          if (existingEmail?.id) existingId = existingEmail.id;
        }

        let hrError: any = null;
        let staffMemberId: string | null = null;

        if (existingId) {
          const { error: updateErr } = await supabase
            .from('staff_members')
            .update(hrPayload)
            .eq('id', existingId);
          hrError = updateErr;
          staffMemberId = existingId;
        } else {
          const { data: staffMember, error: insertErr } = await supabase
            .from('staff_members')
            .insert(hrPayload)
            .select('id')
            .single();
          hrError = insertErr;
          staffMemberId = staffMember?.id || null;
        }

        if (hrError) {
          console.error('HR record error:', hrError);
          toast.error('Staff created but HR record failed: ' + hrError.message);
        } else {
          setCreatedStaffMemberId(staffMemberId);
          toast.success('HR payroll record created');
        }
      }

      // Step 3: Create roster entries
      if (formData.roster_entries.length > 0) {
        const rosterRecords = formData.roster_entries.map(entry => ({
          clinic_id: clinicId,
          staff_id: staffRecord.id,
          staff_type: 'staff' as const,
          branch_id: formData.branch_id,
          day_of_week: entry.day_of_week,
          start_time: entry.start_time,
          end_time: entry.end_time,
          is_active: true,
        }));

        const { error: rosterError } = await supabase
          .from('staff_rosters')
          .insert(rosterRecords);

        if (rosterError) {
          console.error('Roster error:', rosterError);
          toast.error('Roster setup failed: ' + rosterError.message);
        } else {
          toast.success('Weekly roster configured');
        }
      }

      // Invalidate caches
      queryClient.invalidateQueries({ queryKey: ['hr-staff-members'] });
      queryClient.invalidateQueries({ queryKey: ['staff-rosters'] });
      queryClient.invalidateQueries({ queryKey: ['clinic-staff'] });

      toast.success('🎉 Staff onboarding complete!');
    } catch (error: any) {
      console.error('Onboarding error:', error);
      toast.error(error.message || 'Onboarding failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <StepAccountDetails formData={formData} updateFormData={updateFormData} />;
      case 2:
        return <StepBranchAssignment formData={formData} updateFormData={updateFormData} branches={branches} />;
      case 3:
        return <StepPayrollSetup formData={formData} updateFormData={updateFormData} />;
      case 4:
        return <StepRosterSchedule formData={formData} updateFormData={updateFormData} branches={branches} />;
      case 5:
        return <StepAttendanceDefaults formData={formData} updateFormData={updateFormData} />;
      case 6:
        return (
          <StepReview
            formData={formData}
            branches={branches}
            credentials={createdCredentials}
            isSubmitting={isSubmitting}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 w-full">
      <OnboardingProgress steps={STEPS} currentStep={currentStep} onStepClick={(step) => step < currentStep && setCurrentStep(step)} />

      <div className="min-h-[400px]">
        {renderStep()}
      </div>

      {/* Navigation buttons */}
      {!createdCredentials && (
        <div className="flex justify-between pt-4 border-t">
          <button
            onClick={handleBack}
            disabled={currentStep === 1}
            className={cn(
              'px-6 py-2 rounded-md text-sm font-medium transition-colors',
              currentStep === 1
                ? 'text-muted-foreground cursor-not-allowed'
                : 'bg-muted hover:bg-muted/80 text-foreground'
            )}
          >
            Back
          </button>
          <div className="flex gap-3">
            <button
              onClick={() => navigate('/clinic-admin/staff')}
              className="px-6 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            {currentStep < STEPS.length ? (
              <button
                onClick={handleNext}
                disabled={!canProceed}
                className={cn(
                  'px-6 py-2 rounded-md text-sm font-medium transition-colors',
                  canProceed
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'bg-muted text-muted-foreground cursor-not-allowed'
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
                  isSubmitting
                    ? 'bg-muted text-muted-foreground cursor-not-allowed'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                )}
              >
                {isSubmitting ? 'Creating...' : 'Complete Onboarding'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Success state with credentials */}
      {createdCredentials && (
        <div className="rounded-lg border border-border bg-muted/40 p-4 text-sm">
          <p className="font-medium text-foreground">Where this person lands after login</p>
          <p className="text-muted-foreground mt-1">
            They sign in at <span className="font-mono">/staff/login</span> and open{' '}
            <span className="font-mono">{staffStationRoute(formData.staff_role)}</span>.
            They can only see the screens for their role.
          </p>
        </div>
      )}

      {createdCredentials && (
        <div className="flex justify-center gap-3 pt-4 border-t">
          <button
            onClick={() => {
              setFormData(INITIAL_FORM_DATA);
              setCreatedCredentials(null);
              setCreatedStaffId(null);
              setCreatedStaffMemberId(null);
              setCurrentStep(1);
            }}
            className="px-6 py-2 rounded-md text-sm font-medium bg-muted hover:bg-muted/80 text-foreground transition-colors"
          >
            Onboard Another Staff
          </button>
          <button
            onClick={() => navigate('/clinic-admin/staff')}
            className="px-6 py-2 rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Go to Staff Directory
          </button>
        </div>
      )}
    </div>
  );
}
