import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

export interface PatientOneSheetData {
  profile: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    avatar_url?: string;
    medical_conditions?: string[];
    allergies?: string[];
    created_at: string;
  };
  consent: {
    consent_given: boolean;
    consent_date?: string;
  };
  stats: {
    totalVisits: number;
    lastVisitDate: string | null;
    totalRevenue: number;
    outstandingAmount: number;
    walletBalance: number;
    activePackages: number;
  };
  aiSummary: {
    latestFacialScore: number | null;
    latestHairScore: number | null;
    biologicalAge: number | null;
    keyFindings: { label: string; score: number }[];
    recommendations: string[];
    latestScanDate: string | null;
  };
  treatments: {
    id: string;
    treatmentContext: string;
    suggestedTreatments: any;
    approvalStatus: string;
  }[];
  packages: {
    id: string;
    name: string;
    sessionsUsed: number;
    totalSessions: number;
    validUntil: string;
    status: string;
  }[];
  recentInvoices: {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    status: string;
    createdAt: string;
  }[];
  recentVisits: {
    id: string;
    date: string;
    doctorName: string;
    type: string;
    status: string;
  }[];
  prescriptions: {
    activeCount: number;
  };
}

export function usePatientOneSheet(patientId: string, doctorId?: string, clinicId?: string) {
  return useQuery({
    queryKey: ['patient-one-sheet', patientId, doctorId, clinicId],
    queryFn: async (): Promise<PatientOneSheetData> => {
      if (!clinicId) throw new Error('Select a clinic');
      const relationshipRes: any = await supabase.from('clinic_patient_relationships')
        .select('consent_given, consent_date, patient:profiles!clinic_patient_relationships_patient_id_fkey(*)')
        .eq('patient_id', patientId).eq('clinic_id', clinicId).is('deleted_at', null).maybeSingle();
      if (relationshipRes.error) throw relationshipRes.error;
      if (!relationshipRes.data?.patient) throw new Error('Patient not available in this clinic');
      const profileRes = { data: relationshipRes.data.patient, error: null };
      const { data: sessions, error: sessionError } = await supabase.from('patient_scan_sessions').select('id')
        .eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (sessionError) throw sessionError;
      const sessionIds = (sessions || []).map(s => s.id);

      const appointmentsRes: any = await supabase
          .from('appointments')
          .select('id, appointment_date, status, doctor_id, appointment_type')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .is('deleted_at', null)
          .order('appointment_date', { ascending: false })
          .limit(50);

      const invoicesRes: any = await supabase
          .from('invoices')
          .select('id, invoice_number, total_amount, paid_amount, status, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(10);

      const walletRes: any = await supabase
          .from('patient_wallets')
          .select('balance')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .maybeSingle();

      const facialRes: any = await supabase
          .from('comprehensive_facial_analysis')
          .select('overall_analysis, skin_metrics, recommendations, created_at')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

      const hairRes: any = await supabase
          .from('comprehensive_hair_analysis')
          .select('overall_health_score, created_at')
          .eq('patient_id', patientId).in('session_id', sessionIds)
          .eq('is_active', true)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

      const treatmentsRes: any = await supabase
          .from('treatment_suggestions')
          .select('id, treatment_context, suggested_treatments, approval_status, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .eq('approval_status', 'approved')
          .order('created_at', { ascending: false })
          .limit(5);

      const packagesRes: any = await supabase
        .from('patient_packages')
        .select('id, sessions_used, total_sessions, valid_until, status, package_id, treatment_packages(package_name)')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .in('status', ['active', 'paused']);

      const prescriptionRes: any = await (supabase
        .from('prescriptions') as any)
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .eq('is_active', true);

      if (profileRes.error) throw profileRes.error;

      const profile = profileRes.data;
      const appointments = appointmentsRes.data || [];
      const invoices = invoicesRes.data || [];
      const packages = packagesRes.data || [];

      // Compute stats
      const completedVisits = appointments.filter(a => a.status === 'completed');
      const totalRevenue = invoices
        .filter(i => i.status !== 'cancelled')
        .reduce((sum, i) => sum + (i.paid_amount || 0), 0);
      const outstandingAmount = invoices
        .filter(i => ['unpaid', 'partially_paid'].includes(i.status || ''))
        .reduce((sum, i) => sum + ((i.total_amount || 0) - (i.paid_amount || 0)), 0);

      // AI summary
      const facialAnalysis = facialRes.data;
      const hairAnalysis = hairRes.data;
      const treatments = treatmentsRes.data || [];
      let facialScore: number | null = null;
      let biologicalAge: number | null = null;
      const keyFindings: { label: string; score: number }[] = [];
      let recommendations: string[] = [];
      const latestScanDate: string | null = facialAnalysis?.created_at ?? hairAnalysis?.created_at ?? null;

      if (facialAnalysis?.overall_analysis) {
        const overall = facialAnalysis.overall_analysis as any;
        facialScore = overall?.overall_health_score ?? null;
        biologicalAge = overall?.biological_age ?? null;
        // Extract recommendations from overall_analysis JSONB
        if (Array.isArray(overall?.recommendations)) {
          recommendations = overall.recommendations;
        }
      }

      // Fallback: use top-level recommendations column
      if (recommendations.length === 0 && Array.isArray(facialAnalysis?.recommendations)) {
        recommendations = facialAnalysis.recommendations;
      }

      if (facialAnalysis?.skin_metrics) {
        const metrics = facialAnalysis.skin_metrics as any;
        if (metrics?.hydration_level != null) keyFindings.push({ label: 'Hydration', score: metrics.hydration_level });
        if (metrics?.elasticity_score != null) keyFindings.push({ label: 'Elasticity', score: metrics.elasticity_score });
        if (metrics?.pigmentation_score != null) keyFindings.push({ label: 'Pigmentation', score: metrics.pigmentation_score });
        if (metrics?.pore_score != null) keyFindings.push({ label: 'Pores', score: metrics.pore_score });
      }

      return {
        profile: {
          id: profile.id,
          full_name: profile.full_name || '',
          email: patientContactEmail(profile.email),
          phone: profile.phone || undefined,
          gender: profile.gender || undefined,
          birth_date: profile.birth_date || undefined,
          avatar_url: profile.avatar_url || undefined,
          medical_conditions: profile.medical_conditions || undefined,
          allergies: profile.allergies || undefined,
          created_at: profile.created_at,
        },
        consent: {
          consent_given: relationshipRes.data?.consent_given ?? false,
          consent_date: relationshipRes.data?.consent_date ?? undefined,
        },
        stats: {
          totalVisits: completedVisits.length,
          lastVisitDate: completedVisits[0]?.appointment_date ?? null,
          totalRevenue,
          outstandingAmount,
          walletBalance: (walletRes.data as any)?.balance ?? 0,
          activePackages: packages.filter(p => p.status === 'active').length,
        },
        aiSummary: {
          latestFacialScore: facialScore,
          latestHairScore: hairAnalysis?.overall_health_score ?? null,
          biologicalAge,
          keyFindings,
          recommendations,
          latestScanDate,
        },
        treatments: treatments.map(t => ({
          id: t.id,
          treatmentContext: t.treatment_context || '',
          suggestedTreatments: t.suggested_treatments,
          approvalStatus: t.approval_status,
        })),
        packages: packages.map(p => ({
          id: p.id,
          name: (p as any).treatment_packages?.package_name || 'Package',
          sessionsUsed: p.sessions_used,
          totalSessions: p.total_sessions,
          validUntil: p.valid_until,
          status: p.status,
        })),
        recentInvoices: (invoices).slice(0, 3).map(i => ({
          id: i.id,
          invoiceNumber: i.invoice_number || '',
          totalAmount: i.total_amount || 0,
          paidAmount: i.paid_amount || 0,
          status: i.status || 'unpaid',
          createdAt: i.created_at,
        })),
        recentVisits: appointments.slice(0, 10).map(a => ({
          id: a.id,
          date: a.appointment_date,
          doctorName: '—',
          type: a.appointment_type || 'consultation',
          status: a.status || 'scheduled',
        })),
        prescriptions: {
          activeCount: prescriptionRes.count ?? 0,
        },
      };
    },
    enabled: !!patientId && !!clinicId,
    staleTime: 30_000,
  });
}
