import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';
import { validateWizardStep } from './wizard/stepValidation';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Stepper } from '@/components/ui/stepper';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Building2, ImageIcon, GitBranch, Settings, UserCheck,
  ChevronLeft, ChevronRight, Loader2,
  Stethoscope, Users, Monitor, Calendar, CheckCircle, SkipForward, Database, KeyRound, UserPlus,
} from 'lucide-react';

import { ClinicWizardData, initialWizardData } from './wizard/types';
import { ClinicBasicInfoStep } from './wizard/ClinicBasicInfoStep';
import { ClinicBrandingStep } from './wizard/ClinicBrandingStep';
import { ClinicBranchStep } from './wizard/ClinicBranchStep';
import { SettingsStep } from './wizard/SettingsStep';
import { AccessRolesStep } from './wizard/AccessRolesStep';
import { PatientsSetupStep } from './wizard/PatientsSetupStep';
import { ClinicOwnerReviewStep } from './wizard/ClinicOwnerReviewStep';
import { DoctorSetupStep } from './wizard/DoctorSetupStep';
import { StaffSetupStep } from './wizard/StaffSetupStep';
import { ClinicResetPanel } from './ClinicResetPanel';
import { KioskSetupStep } from './wizard/KioskSetupStep';
import { ScheduleSetupStep } from './wizard/ScheduleSetupStep';
import { SetupReviewStep } from './wizard/SetupReviewStep';
import { MastersSetupStep } from '@/shared/components/onboarding-wizard/MastersSetupStep';
import { persistClinicSettings, persistClinicAccess } from './wizard/persistSettings';
import { syncWizardBranches, loadClinicBranches } from './wizard/syncBranches';
import { ensureDoctorAccount } from './wizard/ensureDoctorAccount';
import { CredentialsModal } from '@/components/modals/CredentialsModal';
import { useClinicSetupSession } from '@/shared/components/onboarding-wizard/useClinicSetupSession';
import { logSetupEvent } from '@/shared/components/onboarding-wizard/setupLog';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';

const WIZARD_STEP_GUIDANCE: Record<number, {
  title: string;
  description: string;
  guidelines?: string[];
  example?: string;
}> = {
  1: {
    title: 'Clinic Basic Information',
    description: 'Enter your clinic legal entity name, contact details, registration numbers, and physical headquarters address.',
    guidelines: [
      'Provide official registered legal name for tax and invoice generation',
      'Valid email and mobile number are required for system communications and notifications',
      'GSTIN and clinical establishment license can be provided now or verified later',
    ],
    example: 'Apex Skin & Laser Institute, GST: 27AAAAA0000A1Z5, info@apexclinic.com',
  },
  2: {
    title: 'Branding & Visual Identity',
    description: 'Customize clinic logo, brand color accents, tagline, and document header styles for all customer touchpoints.',
    guidelines: [
      'High-resolution PNG/SVG with transparent background is recommended for logos',
      'The selected primary brand color is applied to invoices, patient portal, and prescriptions',
      'Taglines will be displayed on patient summaries and appointment reminders',
    ],
    example: 'Primary Hex: #0284c7 (Sky Blue), Logo: 512x512 PNG, Tagline: "Excellence in Aesthetic Dermatology"',
  },
  3: {
    title: 'Clinic Branches & Locations',
    description: 'Set up your primary facility and any satellite branches or operating suites.',
    guidelines: [
      'Every clinic must have at least one active primary branch',
      'Branch codes should be short and unique (e.g., MAIN, WEST, SATELLITE-1)',
      'Specific branch contact numbers help front-desk routing',
    ],
    example: 'Main Branch (MAIN), Downtown Center (DWTN), Bandra West (BND-01)',
  },
  4: {
    title: 'Owner & Clinic Creation',
    description: 'Specify the primary administrative owner account that will hold top-level governance over the clinic entity.',
    guidelines: [
      'Owner account receives full master administration privileges',
      'A temporary secure password will be generated and displayed upon creation',
      'Completing this step provisions the database entity and unlocks operational configuration',
    ],
    example: 'Dr. Alex Morgan, owner@apexclinic.com, Super Admin role',
  },
  5: {
    title: 'Doctors & Practitioners',
    description: 'Onboard clinicians, dermatologists, specialists, and consulting doctors.',
    guidelines: [
      'Add medical registration numbers (e.g., MCI/State Medical Council) for legal prescriptions',
      'Specify specialties to enable intelligent appointment routing',
      'Login accounts and credentials can be sent to each doctor automatically',
    ],
    example: 'Dr. Ramesh Sharma (Dermatology, Reg: MCI-2018-9482), Fee: ₹1,000',
  },
  6: {
    title: 'Staff & Team Members',
    description: 'Configure front desk receptionists, nurses, cosmetologists, therapists, and billing officers.',
    guidelines: [
      'Assign correct roles to restrict sensitive medical records or financial data access',
      'Staff members can be mapped to specific branches or all branches',
      'Nurses and aestheticians mapped here will be selectable for procedure execution',
    ],
    example: 'Priya Verma (Front Desk, Bandra Branch), Sunita Rao (Laser Therapist)',
  },
  7: {
    title: 'Self-Service & Doctor Kiosks',
    description: 'Register in-clinic iPad / Android tablets or self-check-in digital terminals.',
    guidelines: [
      'Generate secure device pairing codes for each physical kiosk',
      'Specify device location (e.g. Waiting Lounge, Room 102) for audit logging',
      'Kiosks run in locked-down mode for check-ins, consent signing, and photo capture',
    ],
    example: 'Kiosk Reception-A, Waiting Area Tablet 1, Room 3 Consultation Kiosk',
  },
  8: {
    title: 'Schedules & Operational Hours',
    description: 'Define clinic operating days, doctor consultation slots, break intervals, and appointment durations.',
    guidelines: [
      'Set weekly opening and closing hours per branch',
      'Configure slot buffer times (e.g. 15 min or 30 min per slot) to avoid overbooking',
      'Schedules automatically feed online booking and kiosk walk-in queues',
    ],
    example: 'Mon-Sat 09:00 AM - 07:00 PM, 20 min slots, 1 hr lunch break',
  },
  9: {
    title: 'Operational & Clinical Settings',
    description: 'Configure operational rules, billing taxes, SMS/WhatsApp alerts, prescription preferences, and loyalty plans.',
    guidelines: [
      'Toggle auto-invoicing, digital receipts, and tax calculations (GST/VAT)',
      'Configure automated SMS/WhatsApp appointment reminders and follow-up templates',
      'Set default prescription layouts and consent requirement flags',
    ],
    example: 'GST 18%, WhatsApp reminders 2 hrs before appointment, Digital Rx enabled',
  },
  10: {
    title: 'Clinical Masters & Stationery',
    description: 'Set up procedures, lab investigations, medicine catalog, consent templates, inventory, letterheads, and role permissions.',
    guidelines: [
      'Import standard templates from Global Masters or upload clinic CSV/Excel catalogs',
      'Manage digital letterheads, prescription formats, and AI-generated stationery artwork',
      'Configure allowed practitioner roles per procedure (e.g. Doctor only vs Aesthetician allowed)',
    ],
    example: 'HydraFacial (45m, ₹3500, Aesthetician), Biopsy (Doctor only), CBC Lab Test',
  },
  11: {
    title: 'Patient Records & Bulk Import',
    description: 'Import existing patient registries, contact records, medical history, and UHID mappings.',
    guidelines: [
      'Upload CSV or Excel files with columns for Name, Phone, Email, Gender, and DOB',
      'Automatic deduplication prevents duplicate patient profiles across branches',
      'Optional step — patients can also be registered at any time during daily operations',
    ],
    example: 'Import 250 existing patients from legacy clinic software with UHID preservation',
  },
  12: {
    title: 'Role-Based Access & Security',
    description: 'Review and customize role-level permissions, feature visibility, and access safeguards.',
    guidelines: [
      'Control which roles can issue refunds, view profit margins, or export patient data',
      'Ensure compliance with clinical privacy standards and staff accountability',
    ],
    example: 'Front Desk: Appointments & Billing only; Doctors: Clinical Charts; Admins: Full Access',
  },
  13: {
    title: 'Review & Final Launch',
    description: 'Validate onboarding checklist completion, review generated credentials, and finalize clinic launch.',
    guidelines: [
      'Verify all essential items are configured (Branches, Doctors, Basic Settings)',
      'Download or copy generated credentials for staff and clinical team members',
      'Upon completion, the clinic is immediately live and ready for patient consultations',
    ],
    example: 'Clinic readiness score: 100%, 3 Doctors, 4 Staff, 1 Branch active',
  },
};

interface ClinicCreationWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editClinicId?: string | null;
}

interface CreatedCredentials {
  email: string;
  password: string;
  userName: string;
  role: string;
  emailSent?: boolean | null;
  emailError?: string | null;
}

const TOTAL_STEPS = 13;

const WIZARD_STEPS = [
  { title: 'Basic Info', icon: Building2 },
  { title: 'Branding', icon: ImageIcon },
  { title: 'Branches', icon: GitBranch },
  { title: 'Owner', icon: UserCheck },
  { title: 'Doctors', icon: Stethoscope },
  { title: 'Staff', icon: Users },
  { title: 'Kiosks', icon: Monitor },
  { title: 'Schedules', icon: Calendar },
  { title: 'Settings', icon: Settings },
  { title: 'Masters', icon: Database },
  { title: 'Patients', icon: UserPlus },
  { title: 'Access', icon: KeyRound },
  { title: 'Review', icon: CheckCircle },
];

// Optional: Doctors, Staff, Kiosks, Schedules, Masters, Patients, Access
const SKIPPABLE_STEPS = new Set([5, 6, 7, 8, 10, 11, 12]);

/**
 * The 13 steps grouped into four phases so the officer always knows what is
 * needed now versus what can be finished later. Optional phases can be skipped
 * in one click instead of screen by screen.
 */
const WIZARD_PHASES: Array<{ title: string; steps: number[]; required: boolean }> = [
  { title: 'Clinic', steps: [1, 2, 3], required: true },
  { title: 'People', steps: [4, 5, 6], required: true },
  { title: 'Operations', steps: [7, 8, 9], required: false },
  { title: 'Data', steps: [10, 11, 12], required: false },
  { title: 'Review', steps: [13], required: true },
];

const phaseOfStep = (step: number) =>
  WIZARD_PHASES.find((p) => p.steps.includes(step)) ?? WIZARD_PHASES[0];

const countRows = async (table: string, clinicId: string) => {
  const { count } = await (supabase.from(table as any) as any)
    .select('id', { count: 'exact', head: true })
    .eq('clinic_id', clinicId);
  return count || 0;
};

/**
 * First step that still has nothing behind it, so re-opening a half-finished
 * clinic lands where the work stopped rather than on a fixed step.
 */
async function resolveResumeStep(clinicId: string): Promise<number> {
  try {
    const [doctors, staff, kiosks, schedules] = await Promise.all([
      countRows('doctor_profiles', clinicId),
      countRows('branch_staff', clinicId),
      countRows('doctor_kiosks', clinicId),
      countRows('staff_rosters', clinicId),
    ]);
    // Staff and kiosks are optional — never resume on them just because they are empty.
    void staff; void kiosks;
    if (!doctors) return 5;
    if (!schedules) return 8;
    return 13;
  } catch {
    return 5;
  }
}

export function ClinicCreationWizard({ open, onOpenChange, editClinicId }: ClinicCreationWizardProps) {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const [data, setData] = useState<ClinicWizardData>(initialWizardData);
  const [allCredentials, setAllCredentials] = useState<CreatedCredentials[]>([]);
  const [credentialIndex, setCredentialIndex] = useState(0);
  const [sessionCredentials, setSessionCredentials] = useState<CreatedCredentials[]>([]);

  // Email the new owner/doctor logins, and send the platform admin a copy.
  async function deliverCredentials(clinic: any, credentials: CreatedCredentials[]) {
    try {
      const { data: result, error } = await supabase.functions.invoke('send-clinic-credentials', {
        body: {
          clinic_id: clinic?.id,
          clinic_name: clinic?.clinic_name,
          clinic_code: clinic?.clinic_code,
          branch_name: (data as any)?.branches?.[0]?.branch_name || null,
          session_id: sessionId,
          site_url: window.location.origin,
          accounts: credentials.map((credential) => ({
            email: credential.email,
            password: credential.password,
            userName: credential.userName,
            role: credential.role,
          })),
        },
      });
      if (error) throw error;

      const statuses: Array<{ email: string; owner_email_sent: boolean; error?: string }> =
        result?.accounts || [];
      const statusByEmail = new Map(
        statuses.map((status) => [String(status.email).toLowerCase(), status]),
      );

      const withStatus = credentials.map((credential) => {
        const status = statusByEmail.get(credential.email.toLowerCase());
        return {
          ...credential,
          emailSent: status ? status.owner_email_sent : null,
          emailError: status?.error || null,
        };
      });
      setSessionCredentials(withStatus);
      setAllCredentials((current) => (current.length > 0 ? withStatus : current));

      const failed = withStatus.filter((credential) => credential.emailSent === false);
      if (failed.length > 0) {
        toast.warning('Some login emails could not be sent', {
          description: 'Copy the details from the Review step and share them directly.',
        });
      } else {
        toast.success('Login details emailed', {
          description: 'The new users and you have received the details.',
        });
      }

      void logSetupEvent({
        sessionId,
        stepNumber: 4,
        stepKey: 'clinic',
        action: failed.length > 0 ? 'owner_credentials_email_failed' : 'owner_credentials_emailed',
        status: failed.length > 0 ? 'failed' : 'success',
        message: `${withStatus.length - failed.length}/${withStatus.length} login emails sent`,
      });
    } catch (sendError: any) {
      const message = await readEdgeFunctionError(sendError, 'Could not email the login details');
      setSessionCredentials(
        credentials.map((credential) => ({ ...credential, emailSent: false, emailError: message })),
      );
      toast.warning('Login details were not emailed', { description: message });
      void logSetupEvent({
        sessionId,
        stepNumber: 4,
        stepKey: 'clinic',
        action: 'owner_credentials_email_failed',
        status: 'failed',
        message,
      });
    }
  }
  const [createdClinicId, setCreatedClinicId] = useState<string | null>(editClinicId || null);
  const [hasExistingOwner, setHasExistingOwner] = useState(false);
  const loadedClinicIdRef = useRef<string | null>(null);
  const {
    session: setupSession,
    sessionId,
    saveProgress,
    attachClinic,
    completeSession,
    releaseSession,
    abandonSession,
  } = useClinicSetupSession({ enabled: open, clinicId: editClinicId ?? null });

  const isEditMode = !!editClinicId;
  const resumedSessionRef = useRef<string | null>(null);

  // Resume a new-clinic session exactly where it stopped, using the step and
  // form snapshot stored with the session.
  useEffect(() => {
    if (!open || isEditMode || !setupSession) return;
    if (resumedSessionRef.current === setupSession.id) return;
    resumedSessionRef.current = setupSession.id;

    const snapshot = setupSession.wizard_snapshot as Record<string, any> | null;
    if (snapshot && Object.keys(snapshot).length > 0) {
      setData((prev) => ({ ...prev, ...snapshot }));
    }
    if (setupSession.clinic_id) setCreatedClinicId(setupSession.clinic_id);
    if (setupSession.current_step > 1) setCurrentStep(setupSession.current_step);
  }, [open, isEditMode, setupSession]);

  // Remember progress so a refresh or reopen continues the same setup.
  useEffect(() => {
    if (!open || !sessionId) return;
    const timer = setTimeout(() => {
      void saveProgress(currentStep, data as unknown as Record<string, unknown>);
    }, 800);
    return () => clearTimeout(timer);
  }, [open, sessionId, currentStep, data, saveProgress]);

  // Load existing clinic data in edit mode
  useEffect(() => {
    if (!open) {
      loadedClinicIdRef.current = null;
      return;
    }
    if (!editClinicId) return;
    if (loadedClinicIdRef.current === editClinicId) return;
    loadedClinicIdRef.current = editClinicId;
    setCreatedClinicId(editClinicId);
    
    const loadClinicData = async () => {
      const [{ data: clinic }, { count: adminOwnerCount }, { count: docOwnerCount }] = await Promise.all([
        supabase
          .from('clinics')
          .select('*')
          .eq('id', editClinicId)
          .single(),
        supabase
          .from('clinic_admins')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', editClinicId)
          .eq('admin_role', 'owner'),
        supabase
          .from('doctor_profiles')
          .select('id', { count: 'exact', head: true })
          .eq('clinic_id', editClinicId)
          .eq('is_clinic_owner', true),
      ]);

      const clinicHasOwner = (adminOwnerCount || 0) > 0 || (docOwnerCount || 0) > 0;
      setHasExistingOwner(clinicHasOwner);

      // Read back everything that was already saved so re-opening the wizard
      // shows the stored values instead of defaults (which would then overwrite
      // the saved data on the next Next).
      const [{ data: hours }, { data: taxes }, { data: invoiceCfg }] = await Promise.all([
        (supabase as any)
          .from('branch_business_hours')
          .select('weekday, open_time, close_time, is_closed')
          .eq('clinic_id', editClinicId)
          .order('weekday', { ascending: true }),
        (supabase as any)
          .from('clinic_tax_rates')
          .select('tax_name, tax_percent, hsn_sac_code')
          .eq('clinic_id', editClinicId)
          .eq('is_active', true),
        (supabase as any)
          .from('invoice_settings')
          .select('invoice_terms, enabled_payment_methods')
          .eq('clinic_id', editClinicId)
          .maybeSingle(),
      ]);
      const savedBranches = await loadClinicBranches(editClinicId);

      if (clinic) {
        const settings = (clinic.settings as Record<string, any>) || {};

        const hoursByDay = new Map<number, any>();
        (hours || []).forEach((h: any) => {
          if (!hoursByDay.has(h.weekday)) hoursByDay.set(h.weekday, h);
        });

        setData(prev => ({
          ...prev,
          ...savedBranches,
          clinic_name: clinic.clinic_name || '',
          phone: clinic.phone || '',
          email: clinic.email || '',
          address: clinic.address || '',
          license_tier_id: clinic.license_tier_id || '',
          clinic_logo_url: clinic.clinic_logo_url || null,
          settings: {
            ...prev.settings,
            ...settings,
          },
          business_hours: hoursByDay.size
            ? prev.business_hours.map((d) => {
                const saved = hoursByDay.get(d.weekday);
                if (!saved) return d;
                return {
                  weekday: d.weekday,
                  is_open: !saved.is_closed,
                  open_time: (saved.open_time || d.open_time).slice(0, 5),
                  close_time: (saved.close_time || d.close_time).slice(0, 5),
                };
              })
            : prev.business_hours,
          tax_rates: taxes?.length
            ? taxes.map((t: any) => ({
                name: t.tax_name,
                percent: Number(t.tax_percent) || 0,
                hsn_code: t.hsn_sac_code || undefined,
              }))
            : prev.tax_rates,
          invoice: {
            ...prev.invoice,
            prefix: settings.invoice_prefix ?? prev.invoice.prefix,
            header: settings.invoice_header ?? prev.invoice.header,
            footer: settings.invoice_footer ?? prev.invoice.footer,
            terms: invoiceCfg?.invoice_terms ?? prev.invoice.terms,
            enabled_payment_methods:
              invoiceCfg?.enabled_payment_methods ?? prev.invoice.enabled_payment_methods,
          },
        }));

        // No owner yet → the owner step is mandatory. Otherwise resume on the
        // first section that still has nothing in it, instead of a fixed step.
        const sessionStep = setupSession?.current_step;
        setCurrentStep(
          clinicHasOwner
            ? sessionStep && sessionStep > 1
              ? sessionStep
              : await resolveResumeStep(editClinicId)
            : 4,
        );
      }
    };
    loadClinicData();
  }, [editClinicId, open]);

  const handleChange = (updates: Partial<ClinicWizardData>) => {
    setData((prev) => ({ ...prev, ...updates }));
  };


  // Field-level validation drives both the inline messages and the Next button,
  // so a disabled Next always comes with a reason on screen.
  const stepValidation = validateWizardStep(currentStep, data, { hasExistingOwner });
  const stepIssues = [
    ...Object.values(stepValidation.fieldErrors),
    ...stepValidation.blockers,
  ];

  const canProceed: Record<number, boolean> = {
    1: stepValidation.valid,
    2: true,
    3: stepValidation.valid,
    4: stepValidation.valid,
    5: true, // optional
    6: true, // optional
    7: true, // optional
    8: true, // optional
    9: stepValidation.valid,
    10: true, // masters — optional
    11: true, // patients — optional
    12: true, // access — optional
    13: true,
  };

  // Clinic ID available for steps 5+ (either from edit mode or after creation)
  const clinicId = createdClinicId;

  async function createDoctorForBranch(clinicId: string, branchId: string, newDoctor: typeof data.branch_new_doctor): Promise<CreatedCredentials | null> {
    const ensured = await ensureDoctorAccount(clinicId, newDoctor);

    await supabase
      .from('clinic_branches')
      .update({ doctor_id: ensured.userId })
      .eq('id', branchId);

    return {
      email: newDoctor.email,
      password: ensured.temporaryPassword || '(Existing account password)',
      userName: newDoctor.full_name,
      role: 'Branch Doctor',
    };
  }

  /** Assign or create the clinic owner. Safe to run twice. */
  async function assignClinicOwner(targetClinicId: string): Promise<CreatedCredentials | null> {
    if (data.owner_mode === 'existing' && data.owner_id) {
      await supabase
        .from('doctor_profiles')
        .update({
          clinic_id: targetClinicId,
          is_clinic_owner: true,
          clinic_name: data.clinic_name,
          clinic_address: data.address || null,
          clinic_logo_url: data.clinic_logo_url,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', data.owner_id);

      await supabase
        .from('clinic_admins')
        .upsert(
          { clinic_id: targetClinicId, user_id: data.owner_id, admin_role: 'owner' },
          { onConflict: 'clinic_id,user_id' },
        );

      const { data: prof } = await supabase
        .from('profiles')
        .select('email, full_name')
        .eq('id', data.owner_id)
        .maybeSingle();

      return {
        email: prof?.email || 'existing-doctor',
        password: '(Existing account password)',
        userName: prof?.full_name || 'Clinic Owner',
        role: 'Clinic Owner (Existing)',
      };
    }

    if (data.owner_mode !== 'create') return null;

    const ensured = await ensureDoctorAccount(targetClinicId, data.new_doctor);

    await supabase
      .from('doctor_profiles')
      .update({
        clinic_id: targetClinicId,
        is_clinic_owner: true,
        clinic_name: data.clinic_name,
        clinic_address: data.address || null,
        clinic_logo_url: data.clinic_logo_url,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', ensured.userId);

    await supabase
      .from('clinic_admins')
      .upsert(
        { clinic_id: targetClinicId, user_id: ensured.userId, admin_role: 'owner' },
        { onConflict: 'clinic_id,user_id' },
      );

    return {
      email: data.new_doctor.email,
      password: ensured.temporaryPassword || '(Existing account password)',
      userName: data.new_doctor.full_name,
      role: 'Clinic Owner',
    };
  }

  const createClinicMutation = useMutation({
    mutationFn: async () => {
      const credentials: CreatedCredentials[] = [];

      const primaryCode = (data.branch_code || 'MAIN').trim().toUpperCase();
      const { data: creationResult, error: creationError } = await (supabase.rpc as any)('create_or_resume_clinic', {
        p_session_id: sessionId,
        p_creation_key: sessionId,
        p_clinic_name: data.clinic_name,
        p_address: data.address || null,
        p_phone: data.phone || null,
        p_email: data.email || null,
        p_clinic_logo_url: data.clinic_logo_url,
        p_settings: data.settings,
        p_license_tier_id: data.license_tier_id || null,
        p_branch_name: data.branch_name,
        p_branch_code: primaryCode,
        p_branch_address: data.branch_address || data.address || null,
        p_branch_phone: data.branch_phone || data.phone || null,
        p_branch_email: data.branch_email || data.email || null,
        p_branch_is_active: data.branch_is_active,
        p_branch_doctor_id: data.branch_doctor_mode === 'existing' && data.branch_doctor_id ? data.branch_doctor_id : null,
      });
      if (creationError) throw creationError;
      const clinic = creationResult?.clinic;
      const primaryBranch = creationResult?.primary_branch;
      if (!clinic?.id || !primaryBranch?.id) throw new Error('Clinic setup did not return a clinic and primary branch');

      if (data.branch_doctor_mode === 'create') {
        const cred = await createDoctorForBranch(clinic.id, primaryBranch.id, data.branch_new_doctor);
        if (cred) credentials.push(cred);
      } else if (data.branch_doctor_mode === 'existing' && data.branch_doctor_id) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('email, full_name')
          .eq('id', data.branch_doctor_id)
          .maybeSingle();
        if (prof) {
          credentials.push({
            email: prof.email || 'existing-doctor',
            password: '(Existing account password)',
            userName: prof.full_name || 'Branch Doctor',
            role: 'Branch Doctor (Existing)',
          });
        }
      }

      // Every additional branch is written to the database here, so Staff,
      // Kiosks, Schedules and Review all see the real branch list.
      const synced = await syncWizardBranches(clinic.id, data);
      for (const entry of synced) {
        if (entry.index < 0) continue;
        const branch = data.additional_branches[entry.index];
        if (branch?.doctor_mode === 'create') {
          const cred = await createDoctorForBranch(clinic.id, entry.id, branch.new_doctor);
          if (cred) credentials.push(cred);
        } else if (branch?.doctor_mode === 'existing' && branch?.doctor_id) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('email, full_name')
            .eq('id', branch.doctor_id)
            .maybeSingle();
          if (prof) {
            credentials.push({
              email: prof.email || 'existing-doctor',
              password: '(Existing account password)',
              userName: prof.full_name || `${branch.branch_name || 'Branch'} Doctor`,
              role: `${branch.branch_name || 'Branch'} Doctor (Existing)`,
            });
          }
        }
      }

      // Owner (skipped when "Assign owner later" is chosen)
      const ownerCred = await assignClinicOwner(clinic.id);
      if (ownerCred) credentials.unshift(ownerCred);

      return { clinic, credentials, resumed: !!creationResult?.resumed };
    },
    onSuccess: ({ clinic, credentials, resumed }) => {
      isSubmittingRef.current = false;
      queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
      setCreatedClinicId(clinic.id);
      attachClinic(clinic.id);
      if (resumed) {
        toast.info('Clinic already created in this session', {
          description: `${clinic.clinic_name} (${clinic.clinic_code})`,
        });
      } else {
        toast.success(`Clinic "${clinic.clinic_name}" created successfully!`, {
          description: `Clinic code: ${clinic.clinic_code}`,
        });
      }

      if (credentials.length > 0) {
        setAllCredentials(credentials);
        setSessionCredentials(credentials);
        setCredentialIndex(0);
        void deliverCredentials(clinic, credentials);
      } else {
        // Move to step 5 (operational steps)
        setCurrentStep(5);
      }
    },
    onError: (error: any) => {
      isSubmittingRef.current = false;
      void logSetupEvent({
        sessionId,
        stepNumber: 4,
        stepKey: 'clinic',
        action: 'clinic_creation_failed',
        status: 'failed',
        message: error?.message || 'Failed to create clinic',
        error,
      });
      toast.error(error.message || 'Failed to create clinic');
    },
  });

  // Save config for existing clinic
  const saveConfigMutation = useMutation({
    mutationFn: async () => {
      if (!clinicId) throw new Error('No clinic ID');
      const { error } = await supabase
        .from('clinics')
        .update({
          settings: data.settings,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success('Configuration saved');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Failed to save configuration');
    },
  });

  const handleClose = (finished = false) => {
    if (finished) {
      void completeSession();
    } else if (!isEditMode && !createdClinicId && !setupSession?.clinic_id) {
      void abandonSession();
    } else {
      releaseSession();
    }
    setCurrentStep(1);
    setData(initialWizardData);
    setAllCredentials([]);
    setSessionCredentials([]);
    setCredentialIndex(0);
    setCreatedClinicId(editClinicId || null);
    onOpenChange(false);
  };

  const handleCredentialsClose = () => {
    if (credentialIndex < allCredentials.length - 1) {
      setCredentialIndex(credentialIndex + 1);
    } else {
      setAllCredentials([]);
      // After showing credentials, move to step 5
      setCurrentStep(5);
    }
  };

  const isSubmittingRef = useRef(false);

  const handleNext = async () => {
    if (isSubmittingRef.current || createClinicMutation.isPending) return;
    if (currentStep < TOTAL_STEPS && canProceed[currentStep]) {
      // Basic details (name, phone, email, address) are saved on Next once the
      // clinic exists, so reopening the wizard never shows the old values.
      if (currentStep <= 2 && clinicId) {
        const { error: basicErr } = await supabase
          .from('clinics')
          .update({
            clinic_name: data.clinic_name,
            phone: data.phone || null,
            email: data.email || null,
            address: data.address || null,
            clinic_logo_url: data.clinic_logo_url || null,
            updated_at: new Date().toISOString(),
          } as any)
          .eq('id', clinicId);
        if (basicErr) {
          toast.error(basicErr.message || 'Clinic details could not be saved');
          return;
        }
      }
      // Branch edits made after the clinic exists are written straight away, so
      // going back to Branches and forward again never loses a branch.
      if (currentStep === 3 && clinicId) {
        isSubmittingRef.current = true;
        try {
          const synced = await syncWizardBranches(clinicId, data);
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 3,
            stepKey: 'branches',
            action: 'branches_saved',
            message: `${synced.length} branch(es) saved`,
          });
          queryClient.invalidateQueries({ queryKey: ['wizard-branches-select', clinicId] });
        } catch (branchErr: any) {
          toast.error(branchErr?.message || 'Branches could not be saved');
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 3,
            stepKey: 'branches',
            action: 'branches_failed',
            status: 'failed',
            message: branchErr?.message || 'Branches could not be saved',
            error: branchErr,
          });
          isSubmittingRef.current = false;
          return;
        }
        isSubmittingRef.current = false;
      }

      // A setup session can only ever hold one clinic: if this session already
      // created one, never create another — set the owner if still missing and
      // carry on.
      if (currentStep === 4 && !isEditMode && (createdClinicId || setupSession?.clinic_id)) {
        const existingId = createdClinicId || setupSession?.clinic_id || null;
        if (existingId && !createdClinicId) setCreatedClinicId(existingId);
        toast.info('Clinic already created in this session');
        if (existingId && !hasExistingOwner && data.owner_mode !== 'none') {
          isSubmittingRef.current = true;
          try {
            const cred = await assignClinicOwner(existingId);
            setHasExistingOwner(true);
            if (cred) {
              setAllCredentials([cred]);
              setSessionCredentials((prev) => [cred, ...prev]);
              setCredentialIndex(0);
            }
            toast.success('Clinic owner set');
          } catch (err: any) {
            toast.error(err?.message || 'Failed to set clinic owner');
          } finally {
            isSubmittingRef.current = false;
          }
        }
        void logSetupEvent({
          sessionId,
          clinicId: existingId,
          stepNumber: 4,
          stepKey: 'clinic',
          action: 'clinic_creation_skipped',
          status: 'skipped',
          message: 'Next pressed again — existing clinic reused',
        });
        setCurrentStep(5);
        return;
      }

      // Step 4 triggers clinic creation for new clinics
      if (currentStep === 4 && !createdClinicId && !isEditMode) {
        isSubmittingRef.current = true;
        createClinicMutation.mutate();
        return;
      }

      // Step 4 in edit mode: if clinic had no owner, assign/create the owner now
      if (currentStep === 4 && isEditMode && !hasExistingOwner && clinicId) {
        if (data.owner_mode === 'none') {
          setCurrentStep(5);
          return;
        }
        isSubmittingRef.current = true;
        try {
          const cred = await assignClinicOwner(clinicId);
          if (cred) {
            setAllCredentials([cred]);
            setSessionCredentials((prev) => [cred, ...prev]);
            setCredentialIndex(0);
          }
          toast.success(data.owner_mode === 'create' ? 'Clinic owner created' : 'Clinic owner assigned');
          setHasExistingOwner(true);
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 4,
            stepKey: 'owner',
            action: data.owner_mode === 'create' ? 'owner_created' : 'owner_assigned',
            message: 'Clinic owner set',
          });
          queryClient.invalidateQueries({ queryKey: ['admin-clinics'] });
          setCurrentStep(5);
        } catch (err: any) {
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 4,
            stepKey: 'owner',
            action: 'owner_failed',
            status: 'failed',
            message: err?.message || 'Failed to set clinic owner',
            error: err,
          });
          toast.error(err.message || 'Failed to set clinic owner');
        } finally {
          isSubmittingRef.current = false;
        }
        return;
      }

      // Step 9: persist all Settings slices
      if (currentStep === 9 && clinicId) {
        try {
          const res = await persistClinicSettings(clinicId, data);
          if (!res.ok) {
            console.warn('[Wizard] Some settings failed to save:', res.errors);
            const failed = res.results.filter((r) => r.error).map((r) => r.slice);
            toast.warning(`Could not save: ${failed.join(', ')}`, {
              description: 'Everything else was saved. You can retry these in Settings.',
            });
            await logSetupEvent({
              sessionId,
              clinicId,
              stepNumber: 9,
              stepKey: 'settings',
              action: 'settings_partially_saved',
              status: 'failed',
              message: `Could not save: ${failed.join(', ')}`,
              payload: { failed },
              error: res.errors,
            });
          } else {

            toast.success('Settings saved');
            await logSetupEvent({
              sessionId,
              clinicId,
              stepNumber: 9,
              stepKey: 'settings',
              action: 'settings_saved',
              message: 'Clinic settings saved',
            });
          }
        } catch (settingsErr: any) {
          console.warn('[Wizard] persistClinicSettings error:', settingsErr);
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 9,
            stepKey: 'settings',
            action: 'settings_failed',
            status: 'failed',
            message: settingsErr?.message || 'Settings could not be saved',
            error: settingsErr,
          });
        }
      }

      // Step 12: persist access (shifted from 11)
      if (currentStep === 12 && clinicId) {
        try {
          const res = await persistClinicAccess(clinicId, data);
          if (!res.ok) console.warn('[Wizard] Access save failed:', res.errors);
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 12,
            stepKey: 'access',
            action: res.ok ? 'access_saved' : 'access_failed',
            status: res.ok ? 'success' : 'failed',
            message: res.ok ? 'Role access saved' : 'Role access could not be saved',
            error: res.ok ? undefined : res.errors,
          });
        } catch (accessErr: any) {
          console.warn('[Wizard] persistClinicAccess error:', accessErr);
          await logSetupEvent({
            sessionId,
            clinicId,
            stepNumber: 12,
            stepKey: 'access',
            action: 'access_failed',
            status: 'failed',
            message: accessErr?.message || 'Role access could not be saved',
            error: accessErr,
          });
        }
      }

      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      // In edit mode, allow back to step 4 if clinic had no owner, else stop at step 5
      const minStep = isEditMode ? (hasExistingOwner ? 5 : 4) : (createdClinicId ? 5 : 1);
      if (currentStep <= minStep) return;
      setCurrentStep((prev) => prev - 1);
    }
  };

  const handleSkip = () => {
    if (SKIPPABLE_STEPS.has(currentStep) && currentStep < TOTAL_STEPS) {
      setCurrentStep((prev) => prev + 1);
    }
  };

  const handleGoToStep = useCallback((step: number) => {
    const isClinicCreated = !!createdClinicId || isEditMode || !!setupSession?.clinic_id;
    if (step > 4 && !isClinicCreated) {
      toast.warning('Complete Step 4 first', {
        description: 'You must complete Step 4 (Owner & Creation) to create the clinic before jumping to later steps.',
      });
      return;
    }
    setCurrentStep(step);
  }, [createdClinicId, isEditMode, setupSession?.clinic_id]);

  /** Jumps past the whole optional section instead of skipping screen by screen. */
  const handleSkipSection = () => {
    const phase = phaseOfStep(currentStep);
    const next = Math.min(Math.max(...phase.steps) + 1, TOTAL_STEPS);
    const isClinicCreated = !!createdClinicId || isEditMode || !!setupSession?.clinic_id;
    if (next > 4 && !isClinicCreated) {
      toast.warning('Complete Step 4 (Clinic Creation) first before skipping to optional operational steps.');
      return;
    }
    setCurrentStep(next);
  };

  const renderStep = () => {
    const props = { data, onChange: handleChange, errors: stepValidation.fieldErrors, clinicId };
    if (currentStep > 4 && !clinicId) {
      return (
        <Card className="border-amber-300 bg-amber-50/50 p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center mx-auto text-amber-800">
            <Building2 className="h-6 w-6" />
          </div>
          <h4 className="font-semibold text-amber-900 text-lg">Clinic Creation Required</h4>
          <p className="text-sm text-amber-800 max-w-md mx-auto">
            This step requires an existing clinic. Please complete Step 4 (Owner & Clinic Creation) to create the clinic record before configuring doctors, staff, kiosks, or settings.
          </p>
          <Button className="mt-2" onClick={() => setCurrentStep(4)}>
            Go to Step 4 (Clinic Creation)
          </Button>
        </Card>
      );
    }

    switch (currentStep) {
      case 1: return <ClinicBasicInfoStep {...props} />;
      case 2: return <ClinicBrandingStep {...props} />;
      case 3: return <ClinicBranchStep {...props} />;
      case 4: return <ClinicOwnerReviewStep {...props} />;
      case 5: return clinicId ? <DoctorSetupStep clinicId={clinicId} /> : null;
      case 6: return clinicId ? <StaffSetupStep clinicId={clinicId} onSkip={handleSkip} /> : null;
      case 7: return clinicId ? <KioskSetupStep clinicId={clinicId} /> : null;
      case 8: return clinicId ? <ScheduleSetupStep clinicId={clinicId} /> : null;
      case 9: return <SettingsStep {...props} />;
      case 10: return clinicId ? <div className="space-y-6"><MastersSetupStep clinicId={clinicId} sessionId={sessionId} /><ClinicResetPanel fixedClinicId={clinicId} /></div> : null;
      case 11: return clinicId ? <div className="space-y-6"><PatientsSetupStep clinicId={clinicId} /><ClinicResetPanel fixedClinicId={clinicId} /></div> : null;
      case 12: return <AccessRolesStep {...props} />;
      case 13: return clinicId ? <SetupReviewStep clinicId={clinicId} onGoToStep={handleGoToStep} credentials={sessionCredentials} /> : null;
      default: return null;
    }
  };

  const isLastStep = currentStep === TOTAL_STEPS;
  const isCreationStep = currentStep === 4 && !createdClinicId && !isEditMode;
  const canGoBack = isEditMode ? currentStep > (hasExistingOwner ? 5 : 4) : (createdClinicId ? currentStep > 5 : currentStep > 1);
  const isSkippable = SKIPPABLE_STEPS.has(currentStep);
  const currentPhase = phaseOfStep(currentStep);
  const canSkipSection =
    !currentPhase.required && Math.max(...currentPhase.steps) < TOTAL_STEPS;

  const currentCred = allCredentials[credentialIndex];
  const isClinicCreated = !!createdClinicId || isEditMode || !!setupSession?.clinic_id;

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : handleClose(false))}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between pr-6">
              <span>{isEditMode ? 'Complete Clinic Setup' : 'Create New Clinic'}</span>
              {sessionCredentials.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setAllCredentials(sessionCredentials);
                    setCredentialIndex(0);
                  }}
                  className="text-xs gap-1.5"
                >
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  View Login Credentials ({sessionCredentials.length})
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="py-4 border-b sticky top-0 z-10 bg-background/95 backdrop-blur space-y-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {WIZARD_PHASES.map((phase) => {
                const isCurrent = phase.steps.includes(currentStep);
                const isDone = Math.max(...phase.steps) < currentStep;
                const isLocked = Math.min(...phase.steps) > 4 && !isClinicCreated;
                return (
                  <button
                    key={phase.title}
                    type="button"
                    disabled={isLocked}
                    onClick={() => handleGoToStep(phase.steps[0])}
                    className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${
                      isLocked
                        ? 'opacity-40 cursor-not-allowed bg-muted text-muted-foreground border-border'
                        : isCurrent
                          ? 'bg-primary text-primary-foreground border-primary'
                          : isDone
                            ? 'bg-primary/10 text-primary border-primary/30'
                            : 'bg-muted text-muted-foreground border-border font-medium'
                    }`}
                    title={isLocked ? 'Complete Step 4 (Clinic Creation) first' : undefined}
                  >
                    {phase.title}
                    {!phase.required && <span className="ml-1 opacity-70">optional</span>}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <p className="text-xs text-muted-foreground">
                  {currentPhase.title} · {WIZARD_STEPS[currentStep - 1]?.title} — step{' '}
                  {currentPhase.steps.indexOf(currentStep) + 1} of {currentPhase.steps.length}
                  {currentPhase.required ? ' (required)' : ' (can be done later)'}
                </p>
                {WIZARD_STEP_GUIDANCE[currentStep] && (
                  <SectionInfoTooltip
                    title={WIZARD_STEP_GUIDANCE[currentStep].title}
                    description={WIZARD_STEP_GUIDANCE[currentStep].description}
                    guidelines={WIZARD_STEP_GUIDANCE[currentStep].guidelines}
                    example={WIZARD_STEP_GUIDANCE[currentStep].example}
                  />
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <Stepper steps={WIZARD_STEPS} currentStep={currentStep} onStepClick={handleGoToStep} />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-6 px-1">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                {renderStep()}
              </motion.div>
            </AnimatePresence>
          </div>

          {stepIssues.length > 0 && (
            <div className="mx-1 mb-2 rounded-md border border-destructive/40 bg-destructive/5 p-3">
              <p className="text-sm font-medium text-destructive">
                Fix {stepIssues.length === 1 ? 'this' : `these ${stepIssues.length} items`} before continuing
              </p>
              <ul className="mt-1 list-disc pl-5 text-xs text-destructive/90 space-y-0.5">
                {stepIssues.slice(0, 8).map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter className="border-t pt-4">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={canGoBack ? handleBack : () => handleClose(false)}
                >
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  {canGoBack ? 'Back' : 'Cancel'}
                </Button>
                {createdClinicId && !isLastStep && (
                  <Button type="button" variant="ghost" onClick={() => handleClose(false)}>
                    Finish later
                  </Button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {canSkipSection && (
                  <Button type="button" variant="ghost" onClick={handleSkipSection}>
                    <SkipForward className="h-4 w-4 mr-1" />
                    Skip {currentPhase.title}
                  </Button>
                )}

                {isSkippable && !isLastStep && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={handleSkip}
                  >
                    <SkipForward className="h-4 w-4 mr-1" />
                    Skip step
                  </Button>
                )}


                {isLastStep ? (
                  <Button type="button" onClick={() => handleClose(true)}>
                    {isEditMode ? 'Done' : 'Finish'}
                  </Button>
                ) : isCreationStep ? (
                  <Button
                    type="button"
                    onClick={handleNext}
                    disabled={createClinicMutation.isPending || !canProceed[currentStep]}
                  >
                    {createClinicMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        Create & Continue
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </>
                    )}
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={handleNext}
                    disabled={!canProceed[currentStep]}
                  >
                    Next
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
              </div>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {currentCred && (
        <CredentialsModal
          open={!!currentCred}
          onClose={handleCredentialsClose}
          email={currentCred.email}
          password={currentCred.password}
          userType="doctor"
          userName={`${currentCred.userName} (${currentCred.role})`}
        />
      )}
    </>
  );
}
