import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import RouteFrameStepModal from './RouteFrameStepModal';
import { inferScanCategory, type ScanCategory } from '@/components/calendar/utils/scanCategory';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Inline AI Scan step for the visit workflow.
 *
 * Auto-picks the scan category from the appointment's linked services so the
 * doctor lands on the right scan flow (facial / hair / targeted) without an
 * extra picker step.
 */
const categoryToParam = (c: ScanCategory | null): string => {
  if (c === 'hair') return 'hair';
  if (c === 'skin_area') return 'targeted';
  return 'facial';
};

const ScanStepModal: React.FC<StepModalProps> = (props) => {
  const { open, appointmentId } = props;
  const [categoryParam, setCategoryParam] = useState<string>('facial');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      let inferred: ScanCategory | null = null;

      if (appointmentId) {
        const { data } = await (supabase as any)
          .from('appointment_services')
          .select('service:services(name, category)')
          .eq('appointment_id', appointmentId);

        const services = (data || [])
          .map((row: any) => row?.service)
          .filter(Boolean);

        inferred = inferScanCategory(services);
      }

      if (!cancelled) {
        setCategoryParam(categoryToParam(inferred));
        setReady(true);
      }
    })();

    return () => { cancelled = true; };
  }, [open, appointmentId]);

  if (!open || !ready) return null;

  return (
    <RouteFrameStepModal
      {...props}
      target="patient_scan"
      label="AI Scan"
      extraQuery={`categories=${categoryParam}`}
    />
  );
};

export default ScanStepModal;
