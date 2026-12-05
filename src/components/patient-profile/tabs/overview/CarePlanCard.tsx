import { useClinic } from '@/hooks/useClinic';
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Syringe, ClipboardCheck } from 'lucide-react';
import { format } from 'date-fns';

interface Props {
  patientId: string;
}

export const CarePlanCard: React.FC<Props> = ({ patientId }) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id;
  const { data } = useQuery({
    queryKey: ['patient-care-plan-overview', patientId, clinicId],
    enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return null;
      const [bookings, suggestions] = await Promise.all([
        supabase
          .from('procedure_bookings')
          .select('id, booking_status, start_date, total_sessions, completed_sessions, clinic_procedures!inner(procedure_name, clinic_id)')
          .eq('patient_id', patientId).eq('clinic_procedures.clinic_id', clinicId)
          .in('booking_status', ['active', 'in_progress', 'scheduled'])
          .order('start_date', { ascending: false })
          .limit(4),
        supabase
          .from('treatment_suggestions')
          .select('id, plan_name, plan_status, created_at')
          .eq('patient_id', patientId).eq('clinic_id', clinicId)
          .order('created_at', { ascending: false })
          .limit(3),
      ]);
      for (const result of [bookings, suggestions]) if (result.error) throw result.error;
      return {
        bookings: (bookings.data as any[]) || [],
        suggestions: (suggestions.data as any[]) || [],
      };
    },
  });

  const bookings = data?.bookings || [];
  const suggestions = data?.suggestions || [];

  return (
    <Card className="border-border h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-category-medicine" /> Care Plan
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-4">
        {bookings.length === 0 && suggestions.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">No active care plans</p>
        ) : (
          <>
            {bookings.length > 0 && (
              <div className="space-y-3">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Active procedures
                </p>
                {bookings.map((p: any) => {
                  const total = p.total_sessions || 1;
                  const done = p.completed_sessions || 0;
                  const pct = Math.round((done / total) * 100);
                  return (
                    <div key={p.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Syringe className="h-3.5 w-3.5 text-category-medicine shrink-0" />
                          <p className="text-sm font-medium truncate">
                            {p.clinic_procedures?.procedure_name || 'Procedure'}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px] capitalize shrink-0">
                          {p.booking_status?.replace(/_/g, ' ')}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={pct} className="h-2 flex-1" />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">{done}/{total}</span>
                      </div>
                      {p.start_date && (
                        <p className="text-[11px] text-muted-foreground">
                          Started {format(new Date(p.start_date), 'dd MMM yyyy')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            {suggestions.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold">
                  Treatment suggestions
                </p>
                {suggestions.map((pl: any) => (
                  <div key={pl.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                    <p className="text-sm font-medium truncate">{pl.plan_name || 'Treatment plan'}</p>
                    <Badge variant="outline" className="text-[10px] capitalize">{pl.plan_status || 'suggested'}</Badge>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};
