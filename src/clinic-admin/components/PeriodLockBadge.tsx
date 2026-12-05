import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Lock, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';

/**
 * Badge shown on financial reports indicating whether the report's period overlaps
 * a locked accounting period. Provides an audit-trail signal that figures are final.
 */
export const PeriodLockBadge: React.FC<{ periodEnd?: Date | string }> = ({ periodEnd }) => {
  const { clinicId } = useClinicAdminAuth();
  const endDate = periodEnd ? new Date(periodEnd).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);

  const { data } = useQuery({
    queryKey: ['period-lock', clinicId, endDate],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('accounting_period_locks')
        .select('id, period_start, period_end, locked_at, locked_by, reason')
        .eq('clinic_id', clinicId!)
        .eq('is_active', true)
        .lte('period_start', endDate)
        .gte('period_end', endDate)
        .maybeSingle();
      if (error) return null;
      return data;
    },
  });

  const locked = !!data;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant={locked ? 'secondary' : 'outline'} className="gap-1 cursor-help">
            {locked ? <Lock className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
            {locked ? 'Period Locked' : 'Open Period'}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          {locked
            ? `Locked ${data?.period_start} → ${data?.period_end}. Edits to invoices in this range are blocked.`
            : 'Period is open. Figures may still change as invoices are edited.'}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default PeriodLockBadge;
