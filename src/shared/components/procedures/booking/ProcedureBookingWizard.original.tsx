import React, { useState, useEffect } from 'react';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ArrowRight, Check } from 'lucide-react';
import { SelectPatientStep } from './SelectPatientStep';
import { SelectProcedureStep } from './SelectProcedureStep';
import { ConfigureBookingStep } from './ConfigureBookingStep';
import { SetupRemindersStep } from './SetupRemindersStep';
import { ReviewConfirmStep } from './ReviewConfirmStep';
import { useProcedureBookings } from '@/hooks/useProcedureBookings';
import { useBranchContext } from '@/contexts/BranchContext';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { TreatmentTemplate, useTreatmentTemplates } from '@/hooks/useTreatmentTemplates';
import { sendBookingConfirmation } from '@/lib/booking/sendBookingConfirmation';

export interface ProcedureBookingWizardProps {
  initialPatientId?: string | null;
  onDone?: () => void;
  clinicId?: string;
}

export const ProcedureBookingWizard: React.FC<ProcedureBookingWizardProps> = ({
  initialPatientId = null,
  onDone,
  clinicId: propClinicId,
}) => {
  const { selectedBranchId } = useBranchContext();
  const { user, doctorProfile } = useDoctorAuth();
  const effectiveClinicId = propClinicId || doctorProfile?.clinic_id;
  const { isCreatingBooking, createBookingAsync } = useProcedureBookings();
  const { incrementUsageCount } = useTreatmentTemplates(user?.id);

  const [currentStep, setCurrentStep] = useState(initialPatientId ? 2 : 1);

  const [bookingData, setBookingData] = useState<any>({
    patient_id: initialPatientId ?? null,
    procedure_id: null,
    branch_id: selectedBranchId === 'all' ? null : selectedBranchId,
    start_date: new Date().toISOString().split('T')[0],
    start_time: '10:00',
    total_sessions: 1,
    session_frequency: 'weekly',
    custom_interval_days: 7,
    notes: '',
    reminders: {
      pre_procedure: true,
      daily_care: false,
      daily_care_days: 0,
      session_reminder: true,
    },
  });

  const handleTemplateSelect = (template: TreatmentTemplate) => {
    setBookingData((prev: any) => ({
      ...prev,
      total_sessions: template.default_sessions,
      session_frequency: template.default_frequency,
      notes: template.patient_care_guidelines || '',
    }));
    incrementUsageCount.mutate(template.id);
    setCurrentStep(3);
  };

  useEffect(() => {
    setBookingData((prev: any) => ({
      ...prev,
      branch_id: selectedBranchId === 'all' ? null : selectedBranchId,
    }));
  }, [selectedBranchId]);

  const steps = [
    { number: 1, title: 'Select Patient' },
    { number: 2, title: 'Select Procedure' },
    { number: 3, title: 'Configure Booking' },
    { number: 4, title: 'Setup Reminders' },
    { number: 5, title: 'Review & Confirm' },
  ];

  const canProceed = () => {
    switch (currentStep) {
      case 1: return !!bookingData.patient_id;
      case 2: return !!bookingData.procedure_id;
      case 3: return !!bookingData.start_date && bookingData.total_sessions > 0;
      case 4: return true;
      case 5: return true;
      default: return false;
    }
  };

  const handleConfirmBooking = async () => {
    try {
      const res = await createBookingAsync(bookingData);
      if (res?.id) {
        const startDt = bookingData.start_date ? new Date(`${bookingData.start_date} ${bookingData.start_time || '00:00'}`) : null;
        const isPast = startDt && !isNaN(startDt.getTime()) && startDt.getTime() <= Date.now();
        if (!isPast) {
          sendBookingConfirmation([res.id]);
        }
      }
      onDone?.();
    } catch (e) {
      // toast handled in mutation
    }
  };

  const handleNext = () => {
    if (canProceed() && currentStep < 5) setCurrentStep(currentStep + 1);
  };

  const handleBack = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  return (
    <div className="h-full flex flex-col p-3 overflow-hidden">
      <div className="container mx-auto max-w-5xl flex-1 flex flex-col min-h-0">
        {/* Progress Steps */}
        <Card className="p-4 mb-4">
          <div className="flex items-center justify-between mb-3">
            {steps.map((step, idx) => (
              <React.Fragment key={step.number}>
                <div className="flex flex-col items-center">
                  <div className={`
                    w-8 h-8 rounded-full flex items-center justify-center font-medium text-sm
                    ${currentStep > step.number ? 'bg-green-600 text-white' :
                      currentStep === step.number ? 'bg-primary text-primary-foreground' :
                      'bg-muted text-muted-foreground'}
                  `}>
                    {currentStep > step.number ? <Check className="w-4 h-4" /> : step.number}
                  </div>
                  <span className="text-xs mt-1.5 text-center">{step.title}</span>
                </div>
                {idx < steps.length - 1 && (
                  <div className={`flex-1 h-0.5 mx-1.5 ${currentStep > step.number ? 'bg-green-600' : 'bg-muted'}`} />
                )}
              </React.Fragment>
            ))}
          </div>
          <Progress value={(currentStep / 5) * 100} className="h-1.5" />
        </Card>

        {/* Step Content */}
        <Card className="p-2.5 mb-4 flex-1 overflow-y-auto min-h-0">
          {currentStep === 1 && (
            <SelectPatientStep
              selectedPatientId={bookingData.patient_id}
              onSelectPatient={(patientId) => setBookingData({ ...bookingData, patient_id: patientId })}
            />
          )}
          {currentStep === 2 && (
            <SelectProcedureStep
              selectedProcedureId={bookingData.procedure_id}
              onSelectProcedure={(procedureId) => setBookingData({ ...bookingData, procedure_id: procedureId })}
              onSelectTemplate={handleTemplateSelect}
              doctorId={user?.id}
              clinicId={effectiveClinicId}
            />
          )}
          {currentStep === 3 && (
            <ConfigureBookingStep
              bookingData={bookingData}
              onUpdate={(updates) => setBookingData({ ...bookingData, ...updates })}
            />
          )}
          {currentStep === 4 && (
            <SetupRemindersStep
              reminders={bookingData.reminders}
              onUpdate={(reminders) => setBookingData({ ...bookingData, reminders })}
              bookingData={bookingData}
            />
          )}
          {currentStep === 5 && (
            <ReviewConfirmStep bookingData={bookingData} />
          )}
        </Card>

        {/* Navigation */}
        <div className="flex justify-between mt-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handleBack}
            disabled={currentStep === 1 || isCreatingBooking}
          >
            Back
          </Button>

          {currentStep < 5 ? (
            <Button size="sm" onClick={handleNext} disabled={!canProceed()}>
              Next
              <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={handleConfirmBooking}
              disabled={isCreatingBooking}
            >
              {isCreatingBooking ? 'Creating...' : 'Confirm Booking'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProcedureBookingWizard;
