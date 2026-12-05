import { useClinic } from '@/hooks/useClinic';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/consumer/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { usePatientOverview } from '@/hooks/usePatientOverview';
import { useConsentCoverage } from '@/components/patient-profile/hooks/useConsentCoverage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  PatientHeaderBar,
  PatientQuickStats,
  PatientMedicalSummary,
  PatientMedicalRecord,
  PatientClinicalTimeline,
  PatientActiveProcedures,
  PatientBillingSummary,
  PatientTreatmentPlansCard,
  PatientConsentStatus,
  PatientRecentPrescriptions
} from './patient-overview';
import { PatientSessionManager } from './PatientSessionManager';
import { TreatmentPlanPopup } from './TreatmentPlanPopup';
import { EditPatientDialog } from './EditPatientDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Plus } from 'lucide-react';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    medical_conditions?: string[];
    allergies?: string[];
  };
  consent_given: boolean;
  consent_date: string;
  created_at: string;
}

interface PatientDetailsProps {
  patient: Patient;
  onBack: () => void;
  onPatientUpdated?: () => void;
}

export const PatientDetails: React.FC<PatientDetailsProps> = ({ patient, onBack, onPatientUpdated }) => {
  const [activeView, setActiveView] = useState<'overview' | 'sessions'>('overview');
  const [treatmentPlanPopupOpen, setTreatmentPlanPopupOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const { user } = useAuth();
  const { clinic } = useClinic();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Use the unified hook
  const { data: overviewData, isLoading, refetch } = usePatientOverview(
    patient.patient.id,
    user?.id || '', clinic?.id
  );

  // Consent status must reflect the actual signed patient_consents records —
  // not the unrelated clinic_patient_relationships.consent_given flag, which
  // never updates when a patient signs a consent form.
  const { signedCount, pendingCount, rows: consentRows } = useConsentCoverage(patient.patient.id);
  const consentGiven = signedCount > 0 && pendingCount === 0;
  const latestSignedConsent = consentRows.find((r) => r.status === 'signed');
  const consentDate = latestSignedConsent?.signedAt || patient.consent_date;

  const handleDeletePatient = async () => {
    if (!user?.id) return;
    setDeleteLoading(true);
    try {
      const now = new Date().toISOString();
      await supabase
        .from('clinic_patient_relationships')
        .update({ deleted_at: now } as any)
        .eq('patient_id', patient.patient.id)
        .eq('clinic_id', clinic?.id || '00000000-0000-0000-0000-000000000000')
        .is('deleted_at', null);

      toast({ title: 'Patient removed', description: 'Patient has been removed from your list.' });
      navigate('/doctor/patients');
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDeleteLoading(false);
      setDeleteDialogOpen(false);
    }
  };

  const handleDermaSheet = () => {
    navigate(`/doctor/case-sheet/${patient.patient.id}`);
  };

  const handlePatientUpdated = () => {
    onPatientUpdated?.();
    refetch();
  };

  if (activeView === 'sessions') {
    return (
      <PatientSessionManager
        patient={patient}
        doctorId={user?.id || ''}
        onBack={() => setActiveView('overview')}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Compact Header */}
      <PatientHeaderBar
        patient={{
          id: patient.patient.id,
          full_name: patient.patient.full_name,
          email: patientContactEmail(patient.patient.email),
          phone: patient.patient.phone,
          gender: patient.patient.gender,
          birth_date: patient.patient.birth_date,
          allergies: patient.patient.allergies,
        }}
        consentGiven={consentGiven}
        onBack={onBack}
        onEdit={() => setEditDialogOpen(true)}
        onDelete={() => setDeleteDialogOpen(true)}
        onTreatmentPlans={() => setTreatmentPlanPopupOpen(true)}
        onDermaSheet={handleDermaSheet}
      />

      <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Quick Stats Row */}
        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        ) : (
          <PatientQuickStats
            totalSessions={overviewData?.stats.totalSessions || 0}
            activePlans={overviewData?.stats.activePlans || 0}
            lastVisit={overviewData?.stats.lastVisit}
            averageScore={overviewData?.stats.averageScore}
          />
        )}

        {/* AI Medical Summary */}
        {isLoading ? (
          <Skeleton className="h-48" />
        ) : (
          <PatientMedicalSummary
            patientId={patient.patient.id}
            latestAnalyses={overviewData?.latestAnalyses || {}}
            onViewDermaSheet={handleDermaSheet}
          />
        )}

        {/* Medical Record */}
        <PatientMedicalRecord
          medicalConditions={patient.patient.medical_conditions}
          allergies={patient.patient.allergies}
          doctorNotes={overviewData?.relationship.doctor_notes}
          consentGiven={consentGiven}
          consentDate={consentDate}
        />

        {/* Two Column Layout — Timeline + Procedures */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {isLoading ? (
            <Skeleton className="h-80" />
          ) : (
            <PatientClinicalTimeline
              events={overviewData?.recentEvents || []}
              patientCreatedAt={patient.created_at}
            />
          )}
          {isLoading ? (
            <Skeleton className="h-80" />
          ) : (
            <PatientActiveProcedures
              procedures={overviewData?.activeProcedures || []}
            />
          )}
        </div>

        {/* Business & Clinical Templates Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Billing Summary */}
          {isLoading ? (
            <Skeleton className="h-64" />
          ) : (
            <PatientBillingSummary billing={overviewData?.billing || { totalOutstanding: 0, totalPaid: 0, recentInvoices: [] }} />
          )}

          {/* Treatment Plans */}
          <PatientTreatmentPlansCard patientId={patient.patient.id} />
        </div>

        {/* Consent & Prescriptions Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <PatientConsentStatus patientId={patient.patient.id} />
          <PatientRecentPrescriptions patientId={patient.patient.id} />
        </div>

        {/* Quick Actions */}
        <div className="flex gap-3 justify-center pt-4">
          <Button 
            size="lg" 
            onClick={() => setActiveView('sessions')}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            Start New Session
          </Button>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Patient</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove <strong>{patient.patient.full_name}</strong> from your patient list. 
              The record is preserved internally and can be restored if needed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeletePatient} 
              disabled={deleteLoading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteLoading ? 'Removing...' : 'Remove Patient'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Treatment Plan Popup */}
      <TreatmentPlanPopup
        open={treatmentPlanPopupOpen}
        onOpenChange={setTreatmentPlanPopupOpen}
        patientId={patient.patient.id}
        doctorId={user?.id || ''}
        patientName={patient.patient.full_name}
      />

      {/* Edit Patient Dialog */}
      <EditPatientDialog
        patientId={patient.patient.id}
        clinicId={clinic?.id}
        initialData={{
          full_name: patient.patient.full_name,
          email: patientContactEmail(patient.patient.email),
          phone: patient.patient.phone || null,
          birth_date: patient.patient.birth_date || null,
          gender: patient.patient.gender || null,
          medical_conditions: patient.patient.medical_conditions || null,
          allergies: patient.patient.allergies || null,
        }}
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        onPatientUpdated={handlePatientUpdated}
      />
    </div>
  );
};
