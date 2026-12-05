import { doctorClinicId, NO_CLINIC_ID } from '@/lib/doctorClinic';

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { supabase } from '@/integrations/supabase/client';
import { PatientDetails } from '@/components/doctor/PatientDetails';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';

interface Patient {
  id: string;
  patient: {
    id: string;
    full_name: string;
    email: string;
    created_at: string;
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

export default function DoctorPatientDetails() {
  const { patientId } = useParams();
  const { user, isDoctor, loading } = useDoctorAuth();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [loadingPatient, setLoadingPatient] = useState(true);

  useEffect(() => {
    if (loading) return;

    if (!isDoctor || !user) {
      navigate('/doctor/login', { replace: true });
      return;
    }

    if (patientId) {
      loadPatientDetails();
    }
  }, [loading, isDoctor, user, patientId, navigate]);

  const loadPatientDetails = async () => {
    if (!user || !patientId) return;

    try {
      const { data: relationship, error } = await supabase
        .from('clinic_patient_relationships')
        .select(`
          *,
          patient:profiles!clinic_patient_relationships_patient_id_fkey(
            id,
            full_name,
            email,
            created_at,
            phone,
            gender,
            birth_date,
            medical_conditions,
            allergies
          )
        `)
        .eq('clinic_id', await doctorClinicId(user.id))
        .eq('patient_id', patientId)
        .eq('relationship_status', 'active')
        .is('deleted_at', null)
        .single();

      if (error) {
        console.error('Error loading patient details:', error);
        navigate('/doctor/patients');
        return;
      }

      setPatient(relationship);
    } catch (error) {
      console.error('Error loading patient details:', error);
      navigate('/doctor/patients');
    } finally {
      setLoadingPatient(false);
    }
  };

  const handleBack = () => {
    navigate(-1); // Go back to previous page (dashboard or patients list)
  };

  if (loading || loadingPatient) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!isDoctor || !user) {
    return null;
  }

  if (!patient) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-2xl mx-auto px-4 py-8">
          <Button variant="outline" onClick={handleBack} className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Patients
          </Button>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Patient Not Found</h1>
            <p className="text-gray-600">The requested patient could not be found or you don't have access to view them.</p>
          </div>
        </div>
      </div>
    );
  }

  return <PatientDetails patient={patient} onBack={handleBack} onPatientUpdated={loadPatientDetails} />;
}
