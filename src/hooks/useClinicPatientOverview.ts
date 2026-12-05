import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { patientContactEmail } from '@/lib/patients/patientContactEmail';

export interface DoctorVisit {
  id: string;
  date: string;
  doctorName: string;
  doctorId: string;
  appointmentType: string;
  status: string;
  notes?: string;
  serviceName?: string;
}

export interface UpsellRecommendation {
  id: string;
  type: 'renewal' | 're-engage' | 'cross-sell' | 'follow-up';
  priority: 'high' | 'medium' | 'low';
  title: string;
  rationale: string;
  actionLabel: string;
}

export interface PatientReminder {
  id: string;
  type: 'follow-up' | 'payment' | 'consent' | 'package-expiry' | 'appointment';
  title: string;
  dueDate?: string;
  severity: 'urgent' | 'warning' | 'info';
}

export interface PatientFeedback {
  id: string;
  rating: number;
  comments?: string;
  date: string;
  feedbackType: string;
}

export interface ClinicPatientOverviewData {
  profile: {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    gender?: string;
    birth_date?: string;
    age?: number;
    clinic_patient_id?: string;
    patient_code?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    occupation?: string;
    reference?: string;
    blood_group?: string;
    emergency_contact_name?: string;
    emergency_contact_phone?: string;
    medical_conditions?: string[];
    allergies?: string[];
    avatar_url?: string;
  };
  relationship: {
    consent_given: boolean;
    consent_date?: string;
    created_at: string;
    registered_by_doctor_name?: string;
  };
  stats: {
    totalVisits: number;
    totalRevenue: number;
    activePackages: number;
    averageScore?: number;
  };
  businessIntelligence: {
    lifetimeRevenue: number;
    avgSpendPerVisit: number;
    visitFrequencyDays: number;
    paymentCompliancePercent: number;
    outstandingBalance: number;
    lastVisitDate?: string;
  };
  doctorVisits: DoctorVisit[];
  upsellRecommendations: UpsellRecommendation[];
  reminders: PatientReminder[];
  feedback: PatientFeedback[];
  activeProcedures: Array<{
    id: string;
    packageName: string;
    procedureName: string;
    totalSessions: number;
    sessionsUsed: number;
    validUntil: string;
    status: string;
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

export const useClinicPatientOverview = (patientId: string) => {
  const { clinicId } = useClinicAdminAuth();

  return useQuery({
    queryKey: ['clinic-patient-overview', patientId, clinicId],
    queryFn: async (): Promise<ClinicPatientOverviewData> => {
      if (!clinicId) throw new Error('Select a clinic');
      const [
        relationshipResult,
        appointmentsResult,
        invoicesResult,
        packagesResult,
        feedbackResult,
        sessionsResult,
      ] = await Promise.all([
        // Clinic-patient relationship + profile
        supabase
          .from('clinic_patient_relationships')
          .select(`
            clinic_patient_id, consent_given, consent_date, created_at, registered_by_doctor_id,
            patient:profiles!clinic_patient_relationships_patient_id_fkey(
              id, full_name, email, phone, gender, birth_date, age,
              address_line1, city, state, postal_code,
              clinic_patient_id, patient_code, occupation, reference,
              blood_group, emergency_contact_name, emergency_contact_phone,
              medical_conditions, allergies, avatar_url
            ),
            registered_by:profiles!clinic_patient_relationships_registered_by_doctor_id_fkey(
              full_name
            )
          `)
          .eq('clinic_id', clinicId)
          .eq('patient_id', patientId)
          .eq('relationship_status', 'active')
          .is('deleted_at', null)
          .maybeSingle(),

        // All appointments across all doctors
        supabase
          .from('appointments')
          .select(`
            id, appointment_date, appointment_type, status, notes, visit_type,
            doctor:profiles!appointments_doctor_id_fkey(id, full_name),
            services:appointment_services(service_name)
          `)
          .eq('patient_id', patientId)
          .eq('clinic_id', clinicId)
          .is('deleted_at', null)
          .order('appointment_date', { ascending: false })
          .limit(50),

        // All invoices
        supabase
          .from('invoices')
          .select('id, invoice_number, invoice_date, total_amount, status, paid_amount')
          .eq('patient_id', patientId)
          .eq('clinic_id', clinicId)
          .order('invoice_date', { ascending: false })
          .limit(20),

        // Active packages
        supabase
          .from('patient_packages')
          .select(`
            id, total_sessions, sessions_used, valid_until, status,
            package:treatment_packages(package_name)
          `)
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .in('status', ['active', 'pending']),

        // Feedback
        supabase
          .from('appointment_feedback')
          .select('id, rating, comments, created_at, feedback_type, appointment:appointments!inner(clinic_id)')
          .eq('appointment.clinic_id', clinicId)
          .eq('patient_id', patientId)
          .order('created_at', { ascending: false })
          .limit(10),

        // Scan sessions (all doctors)
        supabase
          .from('patient_scan_sessions')
          .select('id, created_at, session_type')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      for (const result of [relationshipResult, appointmentsResult, invoicesResult, packagesResult, feedbackResult, sessionsResult]) {
        if (result.error) throw result.error;
      }

      const rel = relationshipResult.data;
      const patient = (rel?.patient as any) || {};
      const appointments = (appointmentsResult.data as any[]) || [];
      const invoices = (invoicesResult.data as any[]) || [];
      const packages = (packagesResult.data as any[]) || [];
      const feedbackData = (feedbackResult.data as any[]) || [];
      const sessions = (sessionsResult.data as any[]) || [];

      // Business Intelligence
      const totalPaid = invoices
        .filter(i => i.status === 'paid')
        .reduce((s, i) => s + (i.total_amount || 0), 0);
      const totalOutstanding = invoices
        .filter(i => i.status !== 'paid' && i.status !== 'cancelled')
        .reduce((s, i) => s + ((i.total_amount || 0) - (i.paid_amount || 0)), 0);
      const lifetimeRevenue = totalPaid + totalOutstanding;
      const completedVisits = appointments.filter(a => a.status === 'completed');
      const avgSpendPerVisit = completedVisits.length > 0 ? lifetimeRevenue / completedVisits.length : 0;

      // Visit frequency
      let visitFrequencyDays = 0;
      if (completedVisits.length >= 2) {
        const dates = completedVisits.map(a => new Date(a.appointment_date).getTime()).sort((a, b) => b - a);
        const totalDays = (dates[0] - dates[dates.length - 1]) / (1000 * 60 * 60 * 24);
        visitFrequencyDays = Math.round(totalDays / (dates.length - 1));
      }

      // Payment compliance
      const paidInvoices = invoices.filter(i => i.status === 'paid').length;
      const totalInvoices = invoices.filter(i => i.status !== 'cancelled').length;
      const paymentCompliancePercent = totalInvoices > 0 ? Math.round((paidInvoices / totalInvoices) * 100) : 100;

      // Doctor visits timeline
      const doctorVisits: DoctorVisit[] = appointments.map((a: any) => ({
        id: a.id,
        date: a.appointment_date,
        doctorName: a.doctor?.full_name || 'Unknown',
        doctorId: a.doctor?.id || '',
        appointmentType: a.visit_type || a.appointment_type || 'consultation',
        status: a.status,
        notes: a.notes,
        serviceName: a.services?.[0]?.service_name,
      }));

      // Upsell Recommendations
      const upsellRecommendations: UpsellRecommendation[] = [];
      let recId = 0;

      // Packages nearing completion
      packages.forEach((pkg: any) => {
        const remaining = pkg.total_sessions - pkg.sessions_used;
        if (remaining <= 2 && remaining > 0 && pkg.status === 'active') {
          upsellRecommendations.push({
            id: `rec-${recId++}`,
            type: 'renewal',
            priority: 'high',
            title: `Renew ${pkg.package?.package_name || 'Package'}`,
            rationale: `Only ${remaining} session${remaining > 1 ? 's' : ''} remaining. Recommend renewal for continuity.`,
            actionLabel: 'Suggest Renewal',
          });
        }
      });

      // Re-engage (no visit > 45 days)
      const lastVisitDate = appointments[0]?.appointment_date;
      if (lastVisitDate) {
        const daysSince = Math.floor((Date.now() - new Date(lastVisitDate).getTime()) / (1000 * 60 * 60 * 24));
        if (daysSince > 45) {
          upsellRecommendations.push({
            id: `rec-${recId++}`,
            type: 're-engage',
            priority: daysSince > 90 ? 'high' : 'medium',
            title: 'Re-engage Patient',
            rationale: `No visit in ${daysSince} days. Consider sending a recall or follow-up message.`,
            actionLabel: 'Send Recall',
          });
        }
      }

      // Package expiring soon
      packages.forEach((pkg: any) => {
        if (pkg.valid_until && pkg.status === 'active') {
          const daysUntilExpiry = Math.floor((new Date(pkg.valid_until).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          if (daysUntilExpiry <= 30 && daysUntilExpiry > 0) {
            upsellRecommendations.push({
              id: `rec-${recId++}`,
              type: 'renewal',
              priority: daysUntilExpiry <= 7 ? 'high' : 'medium',
              title: `Package Expiring Soon`,
              rationale: `${pkg.package?.package_name || 'Package'} expires in ${daysUntilExpiry} days with ${pkg.total_sessions - pkg.sessions_used} sessions unused.`,
              actionLabel: 'Extend Package',
            });
          }
        }
      });

      // Reminders
      const reminders: PatientReminder[] = [];
      let remId = 0;

      if (!rel?.consent_given) {
        reminders.push({
          id: `rem-${remId++}`,
          type: 'consent',
          title: 'Consent form not signed',
          severity: 'warning',
        });
      }

      if (totalOutstanding > 0) {
        reminders.push({
          id: `rem-${remId++}`,
          type: 'payment',
          title: `Outstanding balance: ₹${totalOutstanding.toLocaleString()}`,
          severity: totalOutstanding > 5000 ? 'urgent' : 'warning',
        });
      }

      packages.forEach((pkg: any) => {
        if (pkg.valid_until && pkg.status === 'active') {
          const daysUntilExpiry = Math.floor((new Date(pkg.valid_until).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          if (daysUntilExpiry <= 14 && daysUntilExpiry > 0) {
            reminders.push({
              id: `rem-${remId++}`,
              type: 'package-expiry',
              title: `${pkg.package?.package_name || 'Package'} expires in ${daysUntilExpiry} days`,
              dueDate: pkg.valid_until,
              severity: daysUntilExpiry <= 3 ? 'urgent' : 'warning',
            });
          }
        }
      });

      // Feedback
      const feedback: PatientFeedback[] = feedbackData.map((f: any) => ({
        id: f.id,
        rating: f.rating,
        comments: f.comments,
        date: f.created_at,
        feedbackType: f.feedback_type,
      }));

      const activePackages = packages.filter((p: any) => p.status === 'active').length;

      return {
        profile: {
          id: patient.id || patientId,
          full_name: patient.full_name || 'Unknown',
          email: patientContactEmail(patient.email),
          phone: patient.phone,
          gender: patient.gender,
          birth_date: patient.birth_date,
          age: patient.age,
          clinic_patient_id: rel?.clinic_patient_id || patient.clinic_patient_id || patient.patient_code,
          patient_code: patient.patient_code,
          address_line1: patient.address_line1,
          city: patient.city,
          state: patient.state,
          postal_code: patient.postal_code,
          occupation: patient.occupation,
          reference: patient.reference,
          blood_group: patient.blood_group,
          emergency_contact_name: patient.emergency_contact_name,
          emergency_contact_phone: patient.emergency_contact_phone,
          medical_conditions: patient.medical_conditions,
          allergies: patient.allergies,
          avatar_url: patient.avatar_url,
        },
        relationship: {
          consent_given: rel?.consent_given || false,
          consent_date: rel?.consent_date,
          created_at: rel?.created_at || '',
          registered_by_doctor_name: (rel?.registered_by as any)?.full_name,
        },
        stats: {
          totalVisits: completedVisits.length,
          totalRevenue: lifetimeRevenue,
          activePackages,
          averageScore: undefined,
        },
        businessIntelligence: {
          lifetimeRevenue,
          avgSpendPerVisit: Math.round(avgSpendPerVisit),
          visitFrequencyDays,
          paymentCompliancePercent,
          outstandingBalance: totalOutstanding,
          lastVisitDate,
        },
        doctorVisits,
        upsellRecommendations,
        reminders,
        feedback,
        activeProcedures: packages.map((p: any) => ({
          id: p.id,
          packageName: p.package?.package_name || 'Package',
          procedureName: p.package?.package_name || 'Package',
          totalSessions: p.total_sessions,
          sessionsUsed: p.sessions_used,
          validUntil: p.valid_until,
          status: p.status,
        })),
        billing: {
          totalOutstanding,
          totalPaid,
          recentInvoices: invoices.slice(0, 5).map(i => ({
            id: i.id,
            invoiceNumber: i.invoice_number || '',
            date: i.invoice_date,
            total: i.total_amount || 0,
            status: i.status,
          })),
        },
      };
    },
    enabled: !!patientId && !!clinicId,
  });
};
