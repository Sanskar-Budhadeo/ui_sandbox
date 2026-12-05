import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { getImpersonatedClinicId } from '@/shared/lib/impersonation';
import { clinicPatientDisplayId } from '@/lib/clinicPatientDisplayId';
import { fetchClinicPatientRegistry } from '@/lib/patients/fetchClinicPatientRegistry';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

export interface ClinicPatient {
  id: string;
  patient_id: string;
  clinic_patient_id?: string;
  patient_code?: string;
  full_name: string;
  email: string;
  phone?: string;
  gender?: string;
  birth_date?: string;
  age?: number;
  address_line1?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  occupation?: string;
  reference?: string;
  blood_group?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  allergies?: string[];
  medical_conditions?: string[];
  registered_by_doctor_id?: string;
  registered_by_doctor_name?: string;
  relationship_status: string;
  consent_given: boolean;
  consent_date?: string;
  notes?: string;
  created_at: string;
  document_count?: number;
  pdf_count?: number;
  has_historical_doc?: boolean;
}

interface UseClinicPatientsReturn {
  patients: ClinicPatient[];
  totalCount: number;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  searchPatients: (term: string) => ClinicPatient[];
  addPatientToClinic: (patientId: string, notes?: string) => Promise<void>;
}

export const useClinicPatients = (): UseClinicPatientsReturn => {
  const { user } = useAuth();
  const [patients, setPatients] = useState<ClinicPatient[]>([]);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [clinicId, setClinicId] = useState<string | null>(null);

  const fetchPatients = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      /**
       * Clinic ID resolution — priority order (mirrors useClinic.ts + useStaffAuth.ts):
       * 1. Impersonation session   → deployment_officer / super_admin / admin doing clinic onboarding
       * 2. doctor_profiles         → doctors
       * 3. clinic_admins           → clinic owners / managers / staff_admin / finance_admin / operations_admin
       * 4. branch_staff            → branch-level staff (receptionist, nurse, technician …)
       * 5. admin_users check       → super_admin / admin without impersonation → show clear error
       * 6. Legacy fallback         → doctor_patient_relationships (old system, no clinic)
       */
      let resolvedClinicId: string | null = getImpersonatedClinicId();

      if (!resolvedClinicId) {
        // 2. doctor_profiles
        const { data: doctorProfile, error: profileError } = await supabase
          .from('doctor_profiles')
          .select('clinic_id')
          .eq('user_id', user.id)
          .maybeSingle();
        if (profileError) throw profileError;
        resolvedClinicId = doctorProfile?.clinic_id ?? null;
      }

      if (!resolvedClinicId) {
        // 3. clinic_admins (owner / manager / staff_admin / finance_admin / operations_admin)
        const { data: adminRow } = await supabase
          .from('clinic_admins')
          .select('clinic_id')
          .eq('user_id', user.id)
          .maybeSingle();
        resolvedClinicId = adminRow?.clinic_id ?? null;
      }

      if (!resolvedClinicId) {
        // 4. branch_staff (receptionist, nurse, technician, etc.)
        const { data: staffRow } = await supabase
          .from('branch_staff')
          .select('clinic_id')
          .eq('user_id', user.id)
          .eq('is_active', true)
          .limit(1).maybeSingle();
        resolvedClinicId = (staffRow as any)?.clinic_id ?? null;
      }

      if (!resolvedClinicId) {
        // 5. Check if this is a platform admin (super_admin / admin / deployment_officer).
        //    These users operate across all clinics — they MUST use the "View as clinic"
        //    impersonation flow to scope themselves to a specific clinic.
        //    Without impersonation, show a clear error rather than empty data.
        const { data: platformAdmin } = await supabase
          .from('admin_users')
          .select('role')
          .eq('user_id', user.id)
          .maybeSingle();
        if (platformAdmin?.role) {
          setError(
            `You are logged in as a platform ${platformAdmin.role}. ` +
            `To view patients for a specific clinic, use Admin → Clinics → "View as clinic".`
          );
          setPatients([]);
          setLoading(false);
          return;
        }
      }

      const effectiveProfile = resolvedClinicId ? { clinic_id: resolvedClinicId } : null;

      if (!effectiveProfile?.clinic_id) {
        setPatients([]);
        setClinicId(null);
        return;
      }

      setClinicId(effectiveProfile.clinic_id);

      // Single server-side lookup (membership checked inside) — avoids per-row
      // access-rule cost that made the embedded query time out on large clinics.
      const allClinicPatients: any[] = [];
      {
        const rows = (await fetchClinicPatientRegistry(effectiveProfile.clinic_id)).map((r: any) => ({
            ...r,
            patient: {
              id: r.patient_id, full_name: r.full_name, email: r.email, phone: r.phone,
              gender: r.gender, birth_date: r.birth_date, age: r.age,
              address_line1: r.address_line1, city: r.city, state: r.state, postal_code: r.postal_code,
              clinic_patient_id: r.profile_clinic_patient_id, patient_code: r.patient_code,
              occupation: r.occupation, reference: r.reference, blood_group: r.blood_group,
              emergency_contact_name: r.emergency_contact_name, emergency_contact_phone: r.emergency_contact_phone,
              allergies: r.allergies, medical_conditions: r.medical_conditions,
            },
            registered_by: { full_name: r.registered_by_doctor_name },
          }));
          allClinicPatients.push(...rows);
      }
      setTotalCount(allClinicPatients.length);

      const processedPatients: ClinicPatient[] = allClinicPatients.map((rel: any) => ({
        id: rel.id,
        patient_id: rel.patient?.id || rel.patient_id,
        clinic_patient_id: clinicPatientDisplayId(rel),
        patient_code: clinicPatientDisplayId(rel),
        full_name: rel.patient?.full_name || 'Unknown',
        email: patientContactEmail(rel.patient?.email),
        phone: rel.patient?.phone,
        gender: rel.patient?.gender,
        birth_date: rel.patient?.birth_date,
        age: rel.patient?.age,
        address_line1: rel.patient?.address_line1,
        city: rel.patient?.city,
        state: rel.patient?.state,
        postal_code: rel.patient?.postal_code,
        occupation: rel.patient?.occupation,
        reference: rel.patient?.reference,
        blood_group: rel.patient?.blood_group,
        emergency_contact_name: rel.patient?.emergency_contact_name,
        emergency_contact_phone: rel.patient?.emergency_contact_phone,
        allergies: rel.patient?.allergies,
        medical_conditions: rel.patient?.medical_conditions,
        registered_by_doctor_id: rel.registered_by_doctor_id,
        registered_by_doctor_name: rel.registered_by?.full_name,
        relationship_status: rel.relationship_status,
        consent_given: rel.consent_given,
        consent_date: rel.consent_date,
        notes: rel.notes,
        created_at: rel.created_at,
      }));

      // Batch fetch document & PDF counts tied to these patients
      try {
        const patientIds = processedPatients.map(p => p.patient_id).filter(Boolean);
        if (patientIds.length > 0) {
          // Fetch active documents for these patients in batches of 1000
          const chunkSize = 1000;
          const docMap = new Map<string, { total: number; pdfCount: number; hasHistorical: boolean }>();

          for (let i = 0; i < patientIds.length; i += chunkSize) {
            const chunk = patientIds.slice(i, i + chunkSize);
            const { data: docRows, error: docError } = await (supabase.from('patient_documents') as any)
              .select('patient_id, document_type, document_category, file_url, source')
              .in('patient_id', chunk)
              .eq('clinic_id', effectiveProfile.clinic_id)
              .eq('is_active', true);

            if (!docError && docRows) {
              for (const doc of docRows) {
                const current = docMap.get(doc.patient_id) || { total: 0, pdfCount: 0, hasHistorical: false };
                current.total += 1;
                const isPdf = doc.document_type === 'pdf' || (doc.file_url && doc.file_url.toLowerCase().endsWith('.pdf'));
                if (isPdf) current.pdfCount += 1;
                if (
                  doc.document_category === 'historical_case_sheet' ||
                  doc.document_category === 'prior_prescription' ||
                  doc.source === 'casesheet_scan'
                ) {
                  current.hasHistorical = true;
                }
                docMap.set(doc.patient_id, current);
              }
            }
          }

          for (const patient of processedPatients) {
            const info = docMap.get(patient.patient_id);
            if (info) {
              patient.document_count = info.total;
              patient.pdf_count = info.pdfCount;
              patient.has_historical_doc = info.hasHistorical;
            } else {
              patient.document_count = 0;
              patient.pdf_count = 0;
              patient.has_historical_doc = false;
            }
          }
        }
      } catch (docErr) {
        console.warn('[useClinicPatients] Non-fatal error loading patient documents count:', docErr);
      }

      setPatients(processedPatients);

    } catch (err: any) {
      console.error('Error fetching clinic patients:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  const searchPatients = useCallback((term: string) => {
    if (!term.trim()) return patients;
    const lowerTerm = term.toLowerCase();
    return patients.filter((patient) =>
      patient.full_name.toLowerCase().includes(lowerTerm) ||
      patient.email?.toLowerCase().includes(lowerTerm) ||
      patient.phone?.includes(term) ||
      patient.clinic_patient_id?.toLowerCase().includes(lowerTerm) ||
      patient.patient_code?.toLowerCase().includes(lowerTerm) ||
      patient.address_line1?.toLowerCase().includes(lowerTerm) ||
      patient.city?.toLowerCase().includes(lowerTerm) ||
      patient.occupation?.toLowerCase().includes(lowerTerm) ||
      patient.reference?.toLowerCase().includes(lowerTerm) ||
      (lowerTerm === 'pdf' && (patient.pdf_count ?? 0) > 0) ||
      ((lowerTerm === 'doc' || lowerTerm === 'docs' || lowerTerm === 'document' || lowerTerm === 'documents' || lowerTerm === 'files') && (patient.document_count ?? 0) > 0) ||
      ((lowerTerm === 'historical' || lowerTerm === 'history') && !!patient.has_historical_doc)
    );
  }, [patients]);

  const addPatientToClinic = useCallback(async (patientId: string, notes?: string) => {
    if (!user?.id || !clinicId) {
      throw new Error('No clinic associated with this doctor');
    }

    const { error } = await supabase
      .from('clinic_patient_relationships')
      .insert({
        clinic_id: clinicId,
        patient_id: patientId,
        registered_by_doctor_id: user.id,
        relationship_status: 'active',
        consent_given: true,
        consent_date: new Date().toISOString(),
        notes,
      });

    if (error) throw error;

    await fetchPatients();
  }, [user?.id, clinicId, fetchPatients]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  return {
    patients,
    totalCount: totalCount || patients.length,
    loading,
    error,
    refetch: fetchPatients,
    searchPatients,
    addPatientToClinic,
  };
};
