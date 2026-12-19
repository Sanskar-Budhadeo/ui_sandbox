import React, { useState, useEffect } from 'react';

import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ArrowRight, Check, Calendar, Clock, Layers, User } from 'lucide-react';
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
    <div className="min-h-full bg-white px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Compact Progress Stepper */}
        <Card className="rounded-xl border border-neutral-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-2">
            {steps.map((step, idx) => {
              const isDone = currentStep > step.number;
              const isCurrent = currentStep === step.number;
              return (
                <React.Fragment key={step.number}>
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-colors ${
                        isDone
                          ? 'bg-emerald-600 text-white'
                          : isCurrent
                          ? 'bg-neutral-950 text-white'
                          : 'bg-[#FAF8F4] text-neutral-500 border border-neutral-200'
                      }`}
                    >
                      {isDone ? <Check className="w-3.5 h-3.5" /> : step.number}
                    </div>
                    <span
                      className={`text-xs truncate ${
                        isCurrent
                          ? 'font-semibold text-neutral-950 inline'
                          : isDone
                          ? 'font-medium text-neutral-700 hidden md:inline'
                          : 'text-neutral-500 hidden md:inline'
                      }`}
                    >
                      {step.title}
                    </span>
                  </div>
                  {idx < steps.length - 1 && (
                    <div
                      className={`flex-1 h-px min-w-[12px] ${
                        isDone ? 'bg-emerald-600' : 'bg-neutral-200'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <Progress value={(currentStep / 5) * 100} className="h-1 mt-3 bg-neutral-100" />
        </Card>

        {/* Focused Two-Column Booking Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main Step Panel */}
          <Card className="lg:col-span-8 rounded-xl border border-neutral-200 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="min-w-0">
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
            </div>

            {/* Consistent Footer */}
            <div className="flex items-center justify-between pt-4 mt-5 border-t border-neutral-100">
              <Button
                variant="outline"
                size="sm"
                onClick={handleBack}
                disabled={currentStep === 1 || isCreatingBooking}
                className="h-9 px-4 rounded-lg border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-100 hover:text-neutral-950 transition-all duration-150"
              >
                Back
              </Button>

              {currentStep < 5 ? (
                <Button
                  size="sm"
                  onClick={handleNext}
                  disabled={!canProceed()}
                  className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150 disabled:opacity-40"
                >
                  Next
                  <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
                </Button>
              ) : (
                <Button
                  size="sm"
                  onClick={handleConfirmBooking}
                  disabled={isCreatingBooking}
                  className="h-9 px-4 rounded-lg bg-neutral-950 text-white hover:bg-neutral-800 hover:shadow-sm transition-all duration-150"
                >
                  {isCreatingBooking ? 'Creating...' : 'Confirm Booking'}
                </Button>
              )}
            </div>
          </Card>

          {/* Booking Summary Sidebar */}
          <Card className="lg:col-span-4 rounded-xl border border-neutral-200 bg-[#FAF8F4]/60 p-4 sm:p-5 shadow-none space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-950">Booking Summary</h2>
              <span className="text-[11px] font-medium text-neutral-500">Step {currentStep} of 5</span>
            </div>

            {!bookingData.patient_id && !bookingData.procedure_id ? (
              <div className="rounded-lg border border-dashed border-neutral-200 bg-white px-4 py-6 text-center space-y-1.5">
                <User className="w-6 h-6 text-neutral-400 mx-auto" />
                <p className="text-sm font-medium text-neutral-900">Select a patient to begin</p>
                <p className="text-xs text-neutral-500">
                  Your selected patient, procedure, and session schedule will appear here.
                </p>
              </div>
            ) : (
              <div className="rounded-lg border border-neutral-200 bg-white p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Patient</span>
                  <span className="font-medium text-neutral-950">
                    {bookingData.patient_id ? 'Selected' : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Procedure</span>
                  <span className="font-medium text-neutral-950">
                    {bookingData.procedure_id ? 'Selected' : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
                  <span className="inline-flex items-center gap-1 text-neutral-500">
                    <Calendar className="w-3.5 h-3.5" /> Start Date
                  </span>
                  <span className="font-medium text-neutral-900 tabular-nums">{bookingData.start_date || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-neutral-500">
                    <Clock className="w-3.5 h-3.5" /> Time
                  </span>
                  <span className="font-medium text-neutral-900 tabular-nums">{bookingData.start_time || '—'}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-neutral-500">
                    <Layers className="w-3.5 h-3.5" /> Sessions
                  </span>
                  <span className="font-medium text-neutral-900 tabular-nums">{bookingData.total_sessions}</span>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ProcedureBookingWizard;
