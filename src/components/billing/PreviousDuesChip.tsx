/**
 * PreviousDuesChip — shows total outstanding balance across non-cancelled invoices for a patient.
 * Clicking navigates to the patient's Invoices tab so the user can collect payment.
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { AlertCircle } from 'lucide-react';
import { useClinic } from '@/hooks/useClinic';

interface PreviousDuesChipProps {
  patientId: string;
  /** When provided, clicking the chip uses this callback instead of navigating. */
  onClick?: (totalDue: number) => void;
  /** Clinic whose dues to show; defaults to the current clinic. */
  clinicId?: string | null;
  className?: string;
  compact?: boolean;
}

export const PreviousDuesChip: React.FC<PreviousDuesChipProps> = ({
  patientId,
  onClick,
  clinicId: clinicIdProp,
  className = '',
  compact = false,
}) => {
  const navigate = useNavigate();
  const { clinic } = useClinic();
  const clinicId = clinicIdProp || clinic?.id || null;

  const { data: totalDue = 0 } = useQuery({
    queryKey: ['patient-outstanding-dues', patientId, clinicId],
    queryFn: async () => {
      const { data } = await supabase
        .from('invoices')
        .select('total_amount, paid_amount, status')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId!)
        .not('status', 'in', '("cancelled","void","voided","refunded")');
      return (data || []).reduce(
        (sum: number, inv: any) =>
          sum + Math.max(0, (inv.total_amount || 0) - (inv.paid_amount || 0)),
        0
      );
    },
    enabled: !!patientId && !!clinicId,
    staleTime: 30_000,
  });

  if (totalDue <= 0) return null;

  const handleClick = () => {
    if (onClick) onClick(totalDue);
    else navigate({ pathname: window.location.pathname, search: '?tab=invoices' });
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-scoring-poor/10 text-scoring-poor border border-scoring-poor/30 hover:bg-scoring-poor/15 transition-colors ${className}`}
      title="Click to view & collect previous dues"
    >
      <AlertCircle className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      <span className={`font-semibold ${compact ? 'text-[10px]' : 'text-xs'}`}>
        Previous Due ₹{totalDue.toFixed(0)}
      </span>
    </button>
  );
};
