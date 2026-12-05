import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PrescriptionGenerator } from './PrescriptionGenerator';
import { usePrescriptions } from '@/hooks/usePrescriptions';
import { FileText, CheckCircle } from 'lucide-react';

interface PrescriptionButtonProps {
  treatmentPlanId: string;
  doctorId: string;
  patientId: string;
  sessionId?: string;
  size?: 'sm' | 'default';
  variant?: 'default' | 'outline' | 'secondary';
  className?: string;
  showStatus?: boolean;
  onPrescriptionGenerated?: () => void;
}

export const PrescriptionButton: React.FC<PrescriptionButtonProps> = ({
  treatmentPlanId,
  doctorId,
  patientId,
  sessionId,
  size = 'default',
  variant = 'outline',
  className = '',
  showStatus = true,
  onPrescriptionGenerated
}) => {
  const [hasPrescription, setHasPrescription] = useState(false);
  const [isCheckingPrescription, setIsCheckingPrescription] = useState(true);
  const { getPrescriptionsByTreatmentPlan } = usePrescriptions();

  useEffect(() => {
    checkForExistingPrescription();
  }, [treatmentPlanId]);

  const checkForExistingPrescription = async () => {
    try {
      setIsCheckingPrescription(true);
      const prescriptions = await getPrescriptionsByTreatmentPlan(treatmentPlanId);
      setHasPrescription(prescriptions.length > 0);
    } catch (error) {
      console.error('Error checking for prescription:', error);
      setHasPrescription(false);
    } finally {
      setIsCheckingPrescription(false);
    }
  };

  const handlePrescriptionGenerated = () => {
    setHasPrescription(true);
    onPrescriptionGenerated?.();
  };

  if (isCheckingPrescription) {
    return (
      <Button size={size} variant="outline" disabled className={className}>
        <div className="w-4 h-4 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" />
      </Button>
    );
  }

  if (hasPrescription) {
    return (
      <PrescriptionGenerator
        treatmentPlanId={treatmentPlanId}
        doctorId={doctorId}
        patientId={patientId}
        sessionId={sessionId}
        className={className}
        onPrescriptionGenerated={handlePrescriptionGenerated}
        buttonText="View Prescription"
        buttonIcon={<FileText className="w-4 h-4" />}
        isViewMode={true}
      />
    );
  }

  return (
    <PrescriptionGenerator
      treatmentPlanId={treatmentPlanId}
      doctorId={doctorId}
      patientId={patientId}
      sessionId={sessionId}
      className={className}
      onPrescriptionGenerated={handlePrescriptionGenerated}
    />
  );
};