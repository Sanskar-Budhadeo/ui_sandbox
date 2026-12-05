import { useClinic } from '@/hooks/useClinic';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, Pill, FlaskConical } from 'lucide-react';
import { format } from 'date-fns';

interface Props {
  patientId: string;
}

export const PendingOrdersCard: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data } = useQuery({
    queryKey: ['patient-pending-orders', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const [rxRes, labRes] = await Promise.all([
        supabase
          .from('prescriptions')
          .select('id, medications, created_at, is_active')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(4),
        supabase
          .from('lab_test_orders')
          .select('id, test_name, status, ordered_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .in('status', ['ordered', 'pending', 'in_progress', 'collected'])
          .order('ordered_at', { ascending: false })
          .limit(4),
      ]);
      for (const result of [rxRes, labRes]) if (result.error) throw result.error;
      return {
        prescriptions: (rxRes.data as any[]) || [],
        labs: (labRes.data as any[]) || [],
      };
    },
  });

  const labelFromMeds = (meds: any): string => {
    if (!Array.isArray(meds) || meds.length === 0) return 'Prescription';
    const first = meds[0] || {};
    const name = first.medication_name || first.generic_name || first.name || first.brand;
    if (!name) return 'Prescription';
    return meds.length > 1 ? `${name} +${meds.length - 1}` : String(name);
  };

  const items: { id: string; type: 'rx' | 'lab'; label: string; date: string | null; status: string }[] = [];
  (data?.prescriptions || []).forEach((p: any) => items.push({
    id: p.id, type: 'rx', label: labelFromMeds(p.medications), date: p.created_at, status: p.is_active === false ? 'inactive' : 'active'
  }));
  (data?.labs || []).forEach((l: any) => items.push({
    id: l.id, type: 'lab', label: l.test_name || 'Lab order', date: l.ordered_at, status: l.status || 'ordered'
  }));

  return (
    <Card className="border-border h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-scoring-average" /> Pending Orders
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No pending orders</p>
        ) : (
          <div className="space-y-2">
            {items.slice(0, 6).map((it) => {
              const Icon = it.type === 'rx' ? Pill : FlaskConical;
              const tone = it.type === 'rx' ? 'text-category-medicine' : 'text-category-cosmetic';
              return (
                <div key={`${it.type}-${it.id}`} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${tone}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{it.label}</p>
                      {it.date && (
                        <p className="text-[11px] text-muted-foreground">{format(new Date(it.date), 'dd MMM yyyy')}</p>
                      )}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] capitalize shrink-0">{it.status.replace(/_/g, ' ')}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
