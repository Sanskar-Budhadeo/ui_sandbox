import { useClinic } from '@/hooks/useClinic';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, Pill, FlaskConical, ClipboardCheck } from 'lucide-react';
import { EmptyBadge } from './EmptyBadge';

interface Props {
  patientId: string;
}

export const AlertsOrdersCard: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data } = useQuery({
    queryKey: ['patient-overview-alerts-orders', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const [rxRes, labRes, bookings, suggestions] = await Promise.all([
        supabase
          .from('prescriptions')
          .select('id, medications, created_at, is_active')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(3),
        supabase
          .from('lab_test_orders')
          .select('id, test_name, status, ordered_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .in('status', ['ordered', 'pending', 'in_progress', 'collected'])
          .order('ordered_at', { ascending: false })
          .limit(3),
        supabase
          .from('procedure_bookings')
          .select('id, booking_status, total_sessions, completed_sessions, clinic_procedures!inner(procedure_name, clinic_id)')
          .eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId)
          .in('booking_status', ['active', 'in_progress', 'scheduled'])
          .order('start_date', { ascending: false })
          .limit(3),
        supabase
          .from('treatment_suggestions')
          .select('id, plan_name, plan_status')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(2),
      ]);
      for (const result of [rxRes, labRes, bookings, suggestions]) if (result.error) throw result.error;
      return {
        prescriptions: (rxRes.data as any[]) || [],
        labs: (labRes.data as any[]) || [],
        bookings: (bookings.data as any[]) || [],
        suggestions: (suggestions.data as any[]) || [],
      };
    },
  });

  const rx = data?.prescriptions || [];
  const labs = data?.labs || [];
  const bookings = data?.bookings || [];
  const suggestions = data?.suggestions || [];

  const allEmpty =
    rx.length === 0 && labs.length === 0 && bookings.length === 0 && suggestions.length === 0;

  return (
    <Card className="border-border h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <Bell className="h-4 w-4 text-scoring-average" /> Alerts &amp; Orders
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-3">
        {allEmpty && (
          <p className="text-xs text-muted-foreground py-1">
            No active care plans, prescriptions or lab orders
          </p>
        )}
        {!allEmpty && (<>

        {/* Care Plan */}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1 flex items-center gap-1.5">
            <ClipboardCheck className="h-3 w-3 text-category-medicine" /> Care Plan
          </p>
          {bookings.length === 0 && suggestions.length === 0 ? (
            <EmptyBadge label="No active plans" />
          ) : (
            <div className="space-y-1">
              {bookings.map((p: any) => (
                <div key={p.id} className="flex items-center justify-between text-xs">
                  <span className="truncate">{p.clinic_procedures?.procedure_name || 'Procedure'}</span>
                  <Badge variant="outline" className="text-[10px] capitalize shrink-0 ml-2">
                    {p.completed_sessions || 0}/{p.total_sessions || 1}
                  </Badge>
                </div>
              ))}
              {suggestions.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between text-xs">
                  <span className="truncate">{s.plan_name || 'Treatment plan'}</span>
                  <Badge variant="outline" className="text-[10px] capitalize shrink-0 ml-2">
                    {s.plan_status || 'suggested'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Prescriptions */}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1 flex items-center gap-1.5">
            <Pill className="h-3 w-3 text-category-medicine" /> Prescriptions
          </p>
          {rx.length === 0 ? (
            <EmptyBadge label="No pending Rx" />
          ) : (
            <div className="space-y-0.5">
              {rx.map((p: any) => {
                const meds = Array.isArray(p.medications) ? p.medications : [];
                const first = meds[0] || {};
                const name = first.medication_name || first.generic_name || first.name || first.brand || 'Prescription';
                const label = meds.length > 1 ? `${name} +${meds.length - 1}` : String(name);
                return (
                  <div key={p.id} className="flex items-center justify-between text-xs">
                    <span className="truncate">{label}</span>
                    <span className="text-[10px] text-muted-foreground capitalize shrink-0 ml-2">
                      {p.is_active === false ? 'inactive' : 'active'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Lab orders */}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold mb-1 flex items-center gap-1.5">
            <FlaskConical className="h-3 w-3 text-category-cosmetic" /> Lab Orders
          </p>
          {labs.length === 0 ? (
            <EmptyBadge label="No pending labs" />
          ) : (
            <div className="space-y-0.5">
              {labs.map((l: any) => (
                <div key={l.id} className="flex items-center justify-between text-xs">
                  <span className="truncate">{l.test_name || 'Lab order'}</span>
                  <span className="text-[10px] text-muted-foreground capitalize shrink-0 ml-2">
                    {(l.status || 'ordered').replace(/_/g, ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
        </>)}
      </CardContent>
    </Card>
  );
};
