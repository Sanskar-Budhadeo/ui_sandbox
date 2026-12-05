import React from 'react';
import { useClinicPatientOverview } from '@/hooks/useClinicPatientOverview';
import { Card, CardContent } from '@/components/ui/card';
import { Calendar, IndianRupee, Package, Users, Loader2 } from 'lucide-react';
import { PatientBusinessIntelligence } from '@/clinic-admin/components/patient-detail/PatientBusinessIntelligence';
import { PatientUpsellRecommendations } from '@/clinic-admin/components/patient-detail/PatientUpsellRecommendations';
import { PatientRemindersAndFeedback } from '@/clinic-admin/components/patient-detail/PatientRemindersAndFeedback';
import { PatientDoctorJourney } from '@/clinic-admin/components/patient-detail/PatientDoctorJourney';
import { PatientBillingSummary } from '@/shared/components/patients/PatientBillingSummary';
import { PatientActiveProcedures } from '@/shared/components/patients/PatientActiveProcedures';

/** Clinic business view of a patient (moved from the old Clinic Admin patient screen). */
export default function BusinessInsightsTab({ patientId }: { patientId: string }) {
  const { data, isLoading, error } = useClinicPatientOverview(patientId);
  if (isLoading) return <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  if (error || !data) return <p className="text-sm text-muted-foreground py-8 text-center">Business insights are not available for this patient.</p>;
  const { relationship, stats, businessIntelligence, doctorVisits, upsellRecommendations, reminders, feedback, activeProcedures, billing } = data as any;
  const tiles = [
    { icon: Calendar, label: 'Total Visits', value: stats.totalVisits },
    { icon: IndianRupee, label: 'Total Revenue', value: `₹${Number(stats.totalRevenue || 0).toLocaleString()}` },
    { icon: Package, label: 'Active Packages', value: stats.activePackages },
    { icon: Users, label: 'Registered By', value: relationship?.registered_by_doctor_name || '—' },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tiles.map((t) => (
          <Card key={t.label} className="border-border/50">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10"><t.icon className="w-4 h-4 text-primary" /></div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground truncate">{t.label}</p>
                <p className="text-lg font-semibold truncate text-foreground">{t.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <PatientBusinessIntelligence data={businessIntelligence} />
          <PatientUpsellRecommendations recommendations={upsellRecommendations} />
          <PatientBillingSummary billing={billing} />
          {activeProcedures?.length > 0 && <PatientActiveProcedures procedures={activeProcedures} />}
        </div>
        <div className="space-y-6">
          <PatientRemindersAndFeedback reminders={reminders} feedback={feedback} />
          <PatientDoctorJourney visits={doctorVisits} />
        </div>
      </div>
    </div>
  );
}
