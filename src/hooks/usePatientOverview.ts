import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

export interface PatientOverviewData {
  profile: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    medical_conditions?: string[];
    allergies?: string[];
    avatar_url?: string;
  };
  relationship: {
    consent_given: boolean;
    consent_date?: string;
    created_at: string;
    doctor_notes?: string;
  };
  stats: {
    totalSessions: number;
    activePlans: number;
    lastVisit?: string;
    averageScore?: number;
  };
  latestAnalyses: {
    facial?: {
      id: string;
      date: string;
      primaryDiagnosis?: string;
      severity?: string;
      conditions?: string[];
      keyFindings?: string[];
    };
    hair?: {
      id: string;
      date: string;
      healthScore?: number;
      primaryCondition?: string;
      keyFindings?: string[];
    };
    skin?: {
      id: string;
      date: string;
      healthScore?: number;
      primaryCondition?: string;
    };
  };
  activeProcedures: Array<{
    id: string;
    packageName: string;
    procedureName: string;
    totalSessions: number;
    sessionsUsed: number;
    validUntil: string;
    status: string;
  }>;
  recentEvents: Array<{
    id: string;
    type: 'session' | 'prescription' | 'invoice' | 'procedure' | 'package_session';
    title: string;
    date: string;
    details?: string;
    status?: string;
  }>;
  billing: {
    totalOutstanding: number;
    totalPaid: number;
    recentInvoices: Array<{
      id: string;
      invoiceNumber: string;
      date: string;
      total: number;
      status: string;
    }>;
  };
}

export const usePatientOverview = (patientId: string, doctorId: string, clinicId?: string) => {
  return useQuery({
    queryKey: ['patient-overview', patientId, doctorId, clinicId],
    queryFn: async (): Promise<PatientOverviewData> => {
      if (!clinicId) throw new Error('Select a clinic');
      const { data: ownedSessions, error: sessionError } = await supabase.from('patient_scan_sessions').select('id')
        .eq('clinic_id', clinicId).eq('patient_id', patientId).eq('clinic_id', clinicId);
      if (sessionError) throw sessionError;
      const ownedIds = (ownedSessions || []).map(s => s.id);
      // Fetch all data in parallel
      const [
        profileResult,
        sessionsResult,
        plansResult,
        facialResult,
        hairResult,
        skinResult,
        proceduresResult,
        prescriptionsResult,
        invoicesResult,
        bookingsResult,
        packageSessionsResult
      ] = await Promise.all([
        // Profile + relationship (maybeSingle: won't throw if no active relationship row)
        supabase
          .from('clinic_patient_relationships')
          .select(`
            consent_given,
            consent_date,
            created_at,
            patient:profiles!clinic_patient_relationships_patient_id_fkey(
              id, full_name, email, phone, gender, birth_date, 
              medical_conditions, allergies, avatar_url
            )
          `)
          .eq('clinic_id', clinicId)
          .eq('patient_id', patientId)
          .eq('relationship_status', 'active')
          .is('deleted_at', null)
          .maybeSingle(),
        
        // Sessions count + last visit (enriched with session_type)
        supabase
          .from('patient_scan_sessions')
          .select('id, created_at, session_type')
          .eq('patient_id', patientId)
          .eq('doctor_id', doctorId)
          .order('created_at', { ascending: false }),
        
        // Active treatment plans
        supabase
          .from('patient_treatment_plans')
          .select('id')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('plan_status', 'active'),
        
        // Latest facial analysis
        supabase
          .from('comprehensive_facial_analysis')
          .select('id, created_at, primary_diagnosis, differential_diagnoses, severity_scores')
          .eq('patient_id', patientId).in('session_id', ownedIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        
        // Latest hair analysis
        supabase
          .from('comprehensive_hair_analysis')
          .select('id, created_at, overall_health_score, overall_analysis')
          .eq('patient_id', patientId).in('session_id', ownedIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        
        // Latest skin analysis
        supabase
          .from('analysis_results')
          .select('id, created_at, overall_health_score, analysis_data')
          .eq('patient_id', patientId).in('session_id', ownedIds)
          .eq('analysis_type', 'skin_targeted')
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        
        // Active procedures/packages
        supabase
          .from('patient_packages')
          .select(`
            id, total_sessions, sessions_used, valid_until, status,
            package:procedure_packages(package_name),
            procedure:clinic_procedures(procedure_name)
          `)
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .in('status', ['active', 'pending']),
        
        // Recent prescriptions
        supabase
          .from('prescriptions')
          .select('id, prescription_number, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(5),
        
        // Recent invoices
        supabase
          .from('invoices')
          .select('id, invoice_number, invoice_date, total_amount, status')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('invoice_date', { ascending: false })
          .limit(5),

        // Procedure bookings
        supabase
          .from('procedure_bookings')
          .select('id, booking_status, start_date, created_at, procedure:clinic_procedures!inner(procedure_name, clinic_id)')
          .eq('patient_id', patientId).eq('procedure.clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(5),

        // Package session usage  
        supabase
          .from('package_session_usage')
          .select('id, session_number, procedure_name, session_date, status, patient_package_id, package:patient_packages!inner(clinic_id, patient_id)')
          .eq('package.clinic_id', clinicId).eq('package.patient_id', patientId)
          .order('session_date', { ascending: false })
          .limit(10)
      ]);

      // Process profile data — fall back to a direct profiles lookup when the
      // doctor_patient_relationship row is missing (kiosk patients, staff-viewed
      // profiles, or brief replication lag after registration).
      let profileData = profileResult.data;
      let patient = (profileData as any)?.patient as any;

      if (profileResult.error) throw profileResult.error;
      if (!patient) throw new Error('Patient not available in this clinic');
      // Calculate stats
      const sessions = sessionsResult.data || [];
      const plans = plansResult.data || [];
      const invoices = invoicesResult.data || [];
      
      // Calculate average score from analyses
      const scores: number[] = [];
      if (hairResult.data?.overall_health_score) scores.push(hairResult.data.overall_health_score);
      if (skinResult.data?.overall_health_score) scores.push(skinResult.data.overall_health_score);
      const averageScore = scores.length > 0 
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) 
        : undefined;

      // Calculate billing totals
      const totalOutstanding = invoices
        .filter(i => i.status !== 'paid')
        .reduce((sum, i) => sum + (i.total_amount || 0), 0);
      const totalPaid = invoices
        .filter(i => i.status === 'paid')
        .reduce((sum, i) => sum + (i.total_amount || 0), 0);

      // Build timeline events
      const events: PatientOverviewData['recentEvents'] = [];
      
      sessions.slice(0, 5).forEach((s: any) => {
        const sessionLabel = s.session_type 
          ? `${s.session_type.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())} Session`
          : 'Scan Session';
        events.push({
          id: s.id,
          type: 'session',
          title: sessionLabel,
          date: s.created_at,
        });
      });

      (prescriptionsResult.data as any[] || []).forEach((p: any) => {
        events.push({
          id: p.id,
          type: 'prescription',
          title: `Prescription ${p.prescription_number || ''}`,
          date: p.created_at,
        });
      });

      invoices.forEach(i => {
        events.push({
          id: i.id,
          type: 'invoice',
          title: `Invoice ${i.invoice_number}`,
          date: i.invoice_date,
          details: `₹${(i.total_amount || 0).toLocaleString()}`,
          status: i.status,
        });
      });

      // Procedure bookings
      (bookingsResult.data as any[] || []).forEach((b: any) => {
        events.push({
          id: b.id,
          type: 'procedure',
          title: `Booked: ${b.procedure?.procedure_name || 'Procedure'}`,
          date: b.start_date || b.created_at,
          status: b.booking_status,
        });
      });

      // Package session usage - filter by patient's package IDs
      const patientPackageIds = (proceduresResult.data || []).map((p: any) => p.id);
      if (patientPackageIds.length > 0) {
        const patientSessions = (packageSessionsResult.data as any[] || []).filter(
          (s: any) => patientPackageIds.includes(s.patient_package_id)
        );
        patientSessions.forEach((s: any) => {
          events.push({
            id: s.id,
            type: 'package_session',
            title: `Session #${s.session_number}: ${s.procedure_name || 'Procedure'}`,
            date: s.session_date,
            status: s.status,
          });
        });
      }

      // Sort events by date
      events.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      // Process facial analysis
      let facialAnalysis: PatientOverviewData['latestAnalyses']['facial'];
      if (facialResult.data) {
        const diagnosis = facialResult.data.primary_diagnosis as any;
        const differentials = facialResult.data.differential_diagnoses as any[];
        const severity = facialResult.data.severity_scores as any;
        facialAnalysis = {
          id: facialResult.data.id,
          date: facialResult.data.created_at || '',
          primaryDiagnosis: diagnosis?.condition || diagnosis?.diagnosis,
          severity: severity?.overall,
          conditions: differentials?.map((d: any) => d.condition || d.diagnosis).filter(Boolean),
          keyFindings: diagnosis?.key_findings || [],
        };
      }

      // Process hair analysis
      let hairAnalysis: PatientOverviewData['latestAnalyses']['hair'];
      if (hairResult.data) {
        const overall = hairResult.data.overall_analysis as any;
        hairAnalysis = {
          id: hairResult.data.id,
          date: hairResult.data.created_at || '',
          healthScore: hairResult.data.overall_health_score || undefined,
          primaryCondition: overall?.primary_condition || overall?.diagnosis,
          keyFindings: overall?.key_findings || overall?.recommendations || [],
        };
      }

      // Process skin analysis
      let skinAnalysis: PatientOverviewData['latestAnalyses']['skin'];
      if (skinResult.data) {
        const data = skinResult.data.analysis_data as any;
        skinAnalysis = {
          id: skinResult.data.id,
          date: skinResult.data.created_at || '',
          healthScore: skinResult.data.overall_health_score || undefined,
          primaryCondition: data?.primary_diagnosis || data?.condition,
        };
      }

      // Process procedures
      const activeProcedures = (proceduresResult.data || []).map((p: any) => ({
        id: p.id,
        packageName: p.package?.package_name || 'Package',
        procedureName: p.procedure?.procedure_name || 'Procedure',
        totalSessions: p.total_sessions,
        sessionsUsed: p.sessions_used,
        validUntil: p.valid_until,
        status: p.status,
      }));

      return {
        profile: {
          id: patient.id,
          full_name: patient.full_name,
          email: patientContactEmail(patient.email),
          phone: patient.phone,
          gender: patient.gender,
          birth_date: patient.birth_date,
          medical_conditions: patient.medical_conditions,
          allergies: patient.allergies,
          avatar_url: patient.avatar_url,
        },
        relationship: {
          consent_given: profileData.consent_given,
          consent_date: profileData.consent_date,
          created_at: profileData.created_at,
          doctor_notes: (profileData as any).doctor_notes,
        },
        stats: {
          totalSessions: sessions.length,
          activePlans: plans.length,
          lastVisit: sessions[0]?.created_at,
          averageScore,
        },
        latestAnalyses: {
          facial: facialAnalysis,
          hair: hairAnalysis,
          skin: skinAnalysis,
        },
        activeProcedures,
        recentEvents: events.slice(0, 10),
        billing: {
          totalOutstanding,
          totalPaid,
          recentInvoices: invoices.map(i => ({
            id: i.id,
            invoiceNumber: i.invoice_number || '',
            date: i.invoice_date,
            total: i.total_amount || 0,
            status: i.status,
          })),
        },
      };
    },
    enabled: !!patientId && !!doctorId && !!clinicId,
  });
};
