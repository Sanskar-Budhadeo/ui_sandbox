import { useClinic } from '@/hooks/useClinic';
import { loadClinicAnalysis } from '@/lib/patients/clinicAnalysis';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface InvoiceRecord {
  id: string;
  invoice_number: string;
  total_amount: number;
  paid_amount: number | null;
  balance_amount: number | null;
  status: string;
  created_at: string;
}

interface AnalysisRecord {
  id: string;
  analysis_type: string;
  analysis_context: string;
  overall_health_score: number | null;
  confidence_score: number | null;
  status: string;
  created_at: string;
}

interface PackageRecord {
  id: string;
  package_id: string;
  total_sessions: number;
  sessions_used: number | null;
  sessions_remaining: number | null;
  status: string;
  valid_until: string;
  purchase_price: number;
}

interface TreatmentPlanRecord {
  id: string;
  plan_name: string;
  plan_status: string | null;
  total_sessions: number;
  completed_sessions: number | null;
  frequency_days: number | null;
  start_date: string;
  end_date: string | null;
  created_at: string | null;
}

interface ProcedureBreakdown {
  name: string;
  count: number;
  completed: number;
}

export interface PatientJourneyData {
  revenue: {
    total: number;
    paid: number;
    outstanding: number;
    avgTicket: number;
    invoices: InvoiceRecord[];
  };
  visits: {
    total: number;
    firstVisit: string | null;
    lastVisit: string | null;
    avgIntervalDays: number;
  };
  analyses: {
    doctorSupervised: AnalysisRecord[];
    consumerSelf: AnalysisRecord[];
  };
  packages: {
    active: PackageRecord[];
    completed: PackageRecord[];
    totalSessions: number;
    usedSessions: number;
  };
  treatmentPlans: TreatmentPlanRecord[];
  procedures: {
    total: number;
    completed: number;
    procedureBreakdown: ProcedureBreakdown[];
  };
  payments: {
    methodBreakdown: { cash: number; card: number; upi: number; other: number };
    totalRefunds: number;
  };
  businessMetrics: {
    conversionRate: number;
    avgRevenuePerVisit: number;
    retentionScore: number;
    scoreTrend: { first: number | null; latest: number | null; delta: number | null };
  };
}

export function useClinicalPatientJourneyData(patientId: string | undefined) {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  return useQuery({
    queryKey: ['clinical-patient-journey', patientId, clinicId],
    queryFn: async (): Promise<PatientJourneyData> => {
      if (!patientId || !clinicId) throw new Error('Patient and clinic required');

      const [
        invoicesRes,
        appointmentsRes,
        doctorAnalysesRes,
        consumerAnalysesRes,
        packagesRes,
        treatmentPlansRes,
        procedureBookingsRes,
        refundsRes,
      ] = await Promise.all([
        supabase
          .from('invoices')
          .select('id, invoice_number, total_amount, paid_amount, balance_amount, status, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),

        supabase
          .from('appointments')
          .select('id, appointment_date, status, procedure_session_id')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .is('deleted_at', null)
          .order('appointment_date', { ascending: true }),

        loadClinicAnalysis(patientId, clinicId).then(data => ({ data, error: null })),
        Promise.resolve({ data: [], error: null }),

        supabase
          .from('patient_packages')
          .select('id, package_id, total_sessions, sessions_used, sessions_remaining, status, valid_until, purchase_price, treatment_packages(package_name)')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),

        supabase
          .from('patient_treatment_plans')
          .select('id, plan_name, plan_status, total_sessions, completed_sessions, frequency_days, start_date, end_date, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false }),

        // Procedure bookings with sessions count via completed_sessions
        supabase
          .from('procedure_bookings')
          .select('id, procedure_id, total_sessions, completed_sessions, booking_status, start_date, clinic_procedures!inner(procedure_name, clinic_id)')
          .eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId)
          .order('start_date', { ascending: false }),

        supabase
          .from('refunds')
          .select('id, refund_amount, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId),
      ]);

      for (const result of [invoicesRes, appointmentsRes, doctorAnalysesRes, packagesRes, treatmentPlansRes, procedureBookingsRes, refundsRes]) if (result.error) throw result.error;

      // Process invoices
      const invoices = (invoicesRes.data || []) as InvoiceRecord[];
      const totalRevenue = invoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
      const totalPaid = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
      const outstanding = invoices.reduce((sum, inv) => sum + (inv.balance_amount || 0), 0);
      const avgTicket = invoices.length > 0 ? totalRevenue / invoices.length : 0;

      // Fetch payments via invoice IDs to get payment method breakdown
      const invoiceIds = invoices.map(inv => inv.id);
      let methodBreakdown = { cash: 0, card: 0, upi: 0, other: 0 };
      if (invoiceIds.length > 0) {
        const { data: paymentsData } = await supabase
          .from('payments')
          .select('amount, payment_method')
          .in('invoice_id', invoiceIds)
          .eq('status', 'completed');
        
        (paymentsData || []).forEach((p: { amount: number; payment_method: string }) => {
          const method = (p.payment_method || '').toLowerCase();
          if (method === 'cash') methodBreakdown.cash += p.amount;
          else if (method === 'card') methodBreakdown.card += p.amount;
          else if (method === 'upi') methodBreakdown.upi += p.amount;
          else methodBreakdown.other += p.amount;
        });
      }

      // Process visits
      const appointments = appointmentsRes.data || [];
      const completedVisits = appointments.filter((a: any) => 
        !['cancelled', 'no_show'].includes(a.status)
      );
      let avgIntervalDays = 0;
      if (completedVisits.length > 1) {
        const first = new Date(completedVisits[0].appointment_date).getTime();
        const last = new Date(completedVisits[completedVisits.length - 1].appointment_date).getTime();
        avgIntervalDays = Math.round((last - first) / (1000 * 60 * 60 * 24) / (completedVisits.length - 1));
      }

      // Process packages
      const pkgs = (packagesRes.data || []) as PackageRecord[];
      const activePackages = pkgs.filter(p => p.status === 'active');
      const completedPackages = pkgs.filter(p => p.status === 'completed');
      const totalSessions = pkgs.reduce((sum, p) => sum + (p.total_sessions || 0), 0);
      const usedSessions = pkgs.reduce((sum, p) => sum + (p.sessions_used || 0), 0);

      // Process procedure bookings
      const bookings = (procedureBookingsRes.data || []) as any[];
      let totalProcSessions = 0;
      let completedProcSessions = 0;
      const procBreakdownMap = new Map<string, { count: number; completed: number }>();
      bookings.forEach((b: any) => {
        const name = b.clinic_procedures?.procedure_name || 'Unknown';
        const total = b.total_sessions || 0;
        const completed = b.completed_sessions || 0;
        totalProcSessions += total;
        completedProcSessions += completed;
        const entry = procBreakdownMap.get(name) || { count: 0, completed: 0 };
        entry.count += total;
        entry.completed += completed;
        procBreakdownMap.set(name, entry);
      });
      const procedureBreakdown: ProcedureBreakdown[] = Array.from(procBreakdownMap.entries()).map(
        ([name, d]) => ({ name, ...d })
      );

      // Process refunds
      const totalRefunds = (refundsRes.data || []).reduce((sum: number, r: any) => sum + (r.refund_amount || 0), 0);

      // Score trend from doctor-supervised analyses
      const doctorAnalyses = (doctorAnalysesRes.data || []) as AnalysisRecord[];
      const scoredAnalyses = doctorAnalyses.filter(a => a.overall_health_score !== null);
      const firstScore = scoredAnalyses.length > 0 ? scoredAnalyses[scoredAnalyses.length - 1].overall_health_score : null;
      const latestScore = scoredAnalyses.length > 0 ? scoredAnalyses[0].overall_health_score : null;
      const scoreDelta = firstScore !== null && latestScore !== null ? latestScore - firstScore : null;

      // Business metrics
      const visitsWithProcedure = completedVisits.filter((v: any) => v.procedure_session_id).length;
      const conversionRate = completedVisits.length > 0
        ? Math.round((visitsWithProcedure / completedVisits.length) * 100)
        : 0;
      const avgRevenuePerVisit = completedVisits.length > 0
        ? totalRevenue / completedVisits.length
        : 0;

      // Retention score based on visit frequency consistency (0-100)
      let retentionScore = 0;
      if (completedVisits.length >= 3) {
        const intervals: number[] = [];
        for (let i = 1; i < completedVisits.length; i++) {
          const diff = new Date(completedVisits[i].appointment_date).getTime() - new Date(completedVisits[i - 1].appointment_date).getTime();
          intervals.push(diff / (1000 * 60 * 60 * 24));
        }
        const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
        const variance = intervals.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / intervals.length;
        const cv = mean > 0 ? Math.sqrt(variance) / mean : 1;
        retentionScore = Math.max(0, Math.min(100, Math.round((1 - cv) * 100)));
      } else if (completedVisits.length === 2) {
        retentionScore = 50;
      } else if (completedVisits.length === 1) {
        retentionScore = 25;
      }

      return {
        revenue: { total: totalRevenue, paid: totalPaid, outstanding, avgTicket, invoices },
        visits: {
          total: completedVisits.length,
          firstVisit: completedVisits[0]?.appointment_date || null,
          lastVisit: completedVisits[completedVisits.length - 1]?.appointment_date || null,
          avgIntervalDays,
        },
        analyses: {
          doctorSupervised: doctorAnalyses,
          consumerSelf: (consumerAnalysesRes.data || []) as AnalysisRecord[],
        },
        packages: { active: activePackages, completed: completedPackages, totalSessions, usedSessions },
        treatmentPlans: (treatmentPlansRes.data || []) as TreatmentPlanRecord[],
        procedures: {
          total: totalProcSessions,
          completed: completedProcSessions,
          procedureBreakdown,
        },
        payments: { methodBreakdown, totalRefunds },
        businessMetrics: {
          conversionRate,
          avgRevenuePerVisit,
          retentionScore,
          scoreTrend: { first: firstScore, latest: latestScore, delta: scoreDelta },
        },
      };
    },
    enabled: !!patientId && !!clinicId,
    staleTime: 5 * 60 * 1000,
  });
}
