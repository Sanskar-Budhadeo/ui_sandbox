/* eslint-disable no-restricted-syntax -- portal shell header or full-screen state; its own title is intentional */
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useClinic } from '@/hooks/useClinic';
import { useClinicSetupStatus } from '../../hooks/useClinicSetupStatus';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  ChevronLeft, 
  ChevronRight, 
  X,
  CheckCircle,
  SkipForward
} from 'lucide-react';

import { WIZARD_STEPS } from './types';
import { WizardStepIndicator } from './WizardStepIndicator';
import { WelcomeStep } from './WelcomeStep';
import { BranchSetupStep } from './BranchSetupStep';
import { KioskSetupStep } from './KioskSetupStep';
import { StaffSetupStep } from './StaffSetupStep';
import { DoctorSetupStep } from './DoctorSetupStep';
import { AdminRolesStep } from './AdminRolesStep';
import { ScheduleSetupStep } from './ScheduleSetupStep';
import { ConfigurationStep } from './ConfigurationStep';
import { MastersSetupStep } from './MastersSetupStep';
import { ReviewStep } from './ReviewStep';
import { SectionInfoTooltip } from '@/components/ui/SectionInfoTooltip';

const SETUP_STEP_GUIDANCE: Record<number, {
  title: string;
  description: string;
  guidelines?: string[];
  example?: string;
}> = {
  1: {
    title: 'Setup Overview',
    description: 'Welcome to your clinic configuration hub. Track onboarding progress and launch readiness.',
    guidelines: [
      'Follow the sequential checklist to unlock operational readiness',
      'Jump directly to incomplete sections using Quick Setup',
    ],
    example: '3 of 9 setup areas completed',
  },
  2: {
    title: 'Branches & Locations',
    description: 'Manage clinic branches, addresses, operating suites, and consultation rooms.',
    guidelines: [
      'Add branch phone numbers, physical addresses, and consultation rooms',
      'Each branch can have distinct schedules and assigned medical staff',
    ],
    example: 'Main Clinic (Suite 401), Satellite Laser Center',
  },
  3: {
    title: 'Doctors & Specialists',
    description: 'Add physicians, dermatologists, and specialists practicing at your clinic.',
    guidelines: [
      'Input medical registration numbers, qualifications, and consultation charges',
      'Doctors can be assigned to one or more branches',
    ],
    example: 'Dr. Anjali Mehta, MBBS, MD (Dermatology)',
  },
  4: {
    title: 'Admin Roles & Permissions',
    description: 'Assign branch administrators and supervisory team members.',
    guidelines: [
      'Grant administrative privileges to trusted practice managers',
      'Define operational vs medical management roles',
    ],
    example: 'Practice Manager role with billing & schedule management',
  },
  5: {
    title: 'Staff & Team Members',
    description: 'Onboard receptionists, nurses, aestheticians, and technicians.',
    guidelines: [
      'Set employee contact details and designate primary branch locations',
      'Select roles to grant appropriate app access permissions',
    ],
    example: 'Receptionist, Laser Technician, Clinical Nurse',
  },
  6: {
    title: 'Kiosks & Terminals',
    description: 'Configure self-check-in kiosks, reception tablets, and clinical photo devices.',
    guidelines: [
      'Pair tablets via unique secure terminal passcodes',
      'Choose whether device operates in patient self-service mode or doctor room mode',
    ],
    example: 'Lounge Check-In Tablet, Doctor Room 1 Device',
  },
  7: {
    title: 'Doctor & Clinic Schedules',
    description: 'Set regular operational days, doctor duty shifts, and slot timings.',
    guidelines: [
      'Configure start/end times and slot intervals per doctor',
      'Enable online appointment booking for open schedule slots',
    ],
    example: 'Mon-Fri 10:00 AM - 06:00 PM, 15-minute appointment slots',
  },
  8: {
    title: 'Pricing & Clinic Configuration',
    description: 'Configure general clinic settings, tax rates, currency, and appointment policies.',
    guidelines: [
      'Specify GST/VAT percentage, currency symbol, and invoice prefix',
      'Set cancellation policies and advance booking windows',
    ],
    example: 'Currency: INR (₹), GST: 18%, Auto-reminder: 24h prior',
  },
  9: {
    title: 'Clinical Masters & Templates',
    description: 'Manage procedure catalog, lab tests, medicines, consent templates, inventory, and letterhead stationery.',
    guidelines: [
      'Import standard templates from Global Masters in one click',
      'Upload or design custom letterhead & prescription headers with AI',
      'Set allowed role permissions for procedure execution',
    ],
    example: 'Skin Treatments, Pathology Panel, Consent Forms, Letterhead Artwork',
  },
  10: {
    title: 'Review & Launch',
    description: 'Verify your setup checklist and confirm clinic readiness.',
    guidelines: [
      'Check off any missing optional items before commencing consultations',
      'Review team credentials and practice workflows',
    ],
    example: 'Clinic ready for live patient intake',
  },
};

export function ClinicSetupWizard() {
  const navigate = useNavigate();
  const { clinic, loading: clinicLoading } = useClinic();
  const setupStatus = useClinicSetupStatus(clinic?.id || null);
  const [currentStep, setCurrentStep] = useState(1);
  const [hasAutoNavigated, setHasAutoNavigated] = useState(false);

  // Smart auto-navigation: jump to first incomplete step on initial load
  useEffect(() => {
    if (!hasAutoNavigated && !setupStatus.loading && clinic?.id) {
      const firstIncomplete = setupStatus.getFirstIncompleteStep();
      if (firstIncomplete > 1) {
        setCurrentStep(firstIncomplete);
      }
      setHasAutoNavigated(true);
    }
  }, [setupStatus.loading, clinic?.id, hasAutoNavigated, setupStatus.getFirstIncompleteStep]);

  // Refetch setup status when step changes
  useEffect(() => {
    if (clinic?.id) {
      setupStatus.refetch();
    }
  }, [currentStep, clinic?.id]);

  const handleNext = () => {
    if (currentStep < WIZARD_STEPS.length) {
      const nextStep = currentStep + 1;
      // Refresh counts before landing on the Review step so it's never stale
      if (nextStep === 10) setupStatus.refetch();
      setCurrentStep(nextStep);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleGoToStep = (step: number) => {
    // Refresh counts before landing on the Review step so it's never stale
    if (step === 10) setupStatus.refetch();
    setCurrentStep(step);
  };

  const handleClose = () => {
    navigate('/clinic-admin');
  };

  const handleQuickSetup = useCallback(() => {
    if (!setupStatus.hasBranches) {
      setCurrentStep(2);
    } else if (!setupStatus.hasDoctors) {
      setCurrentStep(3);
    } else {
      setCurrentStep(setupStatus.getFirstIncompleteStep());
    }
  }, [setupStatus]);

  const handleSkipToNext = useCallback(() => {
    const firstIncomplete = setupStatus.getFirstIncompleteStep();
    setCurrentStep(firstIncomplete);
  }, [setupStatus]);

  const currentStepData = WIZARD_STEPS.find(s => s.id === currentStep);
  const isOptionalStep = currentStepData?.isOptional ?? false;

  if (clinicLoading || setupStatus.loading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-5xl mx-auto space-y-6">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-[500px] w-full" />
        </div>
      </div>
    );
  }

  if (!clinic) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="py-8 text-center">
            <h2 className="text-xl font-semibold mb-2">No Clinic Found</h2>
            <p className="text-muted-foreground mb-4">
              You are not associated with any clinic.
            </p>
            <Button onClick={() => navigate('/clinic-admin')}>
              Go Back
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-nav bg-background border-b">
        <div className="max-w-5xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-semibold">Clinic Setup Wizard</h1>
                {SETUP_STEP_GUIDANCE[currentStep] && (
                  <SectionInfoTooltip
                    title={SETUP_STEP_GUIDANCE[currentStep].title}
                    description={SETUP_STEP_GUIDANCE[currentStep].description}
                    guidelines={SETUP_STEP_GUIDANCE[currentStep].guidelines}
                    example={SETUP_STEP_GUIDANCE[currentStep].example}
                  />
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {currentStepData?.title} — {currentStepData?.description}
              </p>
            </div>
            <Button aria-label="Close" variant="ghost" size="icon" onClick={handleClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <WizardStepIndicator
            steps={WIZARD_STEPS}
            currentStep={currentStep}
            onGoToStep={handleGoToStep}
          />
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 py-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            {currentStep === 1 && (
              <WelcomeStep
                clinic={clinic}
                setupStatus={setupStatus}
                onGoToStep={handleGoToStep}
                onQuickSetup={handleQuickSetup}
              />
            )}
            {currentStep === 2 && <BranchSetupStep clinicId={clinic.id} />}
            {currentStep === 3 && <DoctorSetupStep clinicId={clinic.id} />}
            {currentStep === 4 && <AdminRolesStep clinicId={clinic.id} />}
            {currentStep === 5 && <StaffSetupStep clinicId={clinic.id} onSkip={() => setCurrentStep(6)} />}
            {currentStep === 6 && <KioskSetupStep clinicId={clinic.id} />}
            {currentStep === 7 && <ScheduleSetupStep clinicId={clinic.id} />}
            {currentStep === 8 && <ConfigurationStep clinicId={clinic.id} />}
            {currentStep === 9 && <MastersSetupStep clinicId={clinic.id} />}
            {currentStep === 10 && (
              <ReviewStep
                clinic={clinic}
                setupStatus={setupStatus}
                onGoToStep={handleGoToStep}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-background border-t">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <Button
            variant="outline"
            onClick={handlePrevious}
            disabled={currentStep === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-2" />
            Back
          </Button>

          <div className="flex items-center gap-3">
            <div className="text-sm text-muted-foreground">
              Step {currentStep} of {WIZARD_STEPS.length}
            </div>
            {isOptionalStep && currentStep < WIZARD_STEPS.length && (
              <Button variant="ghost" size="sm" onClick={handleSkipToNext}>
                <SkipForward className="h-4 w-4 mr-1" />
                Skip
              </Button>
            )}
          </div>

          {currentStep < WIZARD_STEPS.length ? (
            <Button onClick={handleNext}>
              Next
              <ChevronRight className="h-4 w-4 ml-2" />
            </Button>
          ) : (
            <Button onClick={handleClose}>
              Finish
              <CheckCircle className="h-4 w-4 ml-2" />
            </Button>
          )}
        </div>
      </div>

      <div className="h-20" />
    </div>
  );
}
