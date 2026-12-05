import { useQuery } from '@tanstack/react-query';
import { HeartPulse } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

type VitalsRow = {
  appointment_id: string | null;
  token_id: string | null;
  blood_pressure_systolic: number | null;
  blood_pressure_diastolic: number | null;
  pulse_rate: number | null;
  temperature: number | null;
  oxygen_saturation: number | null;
  respiratory_rate: number | null;
  weight: number | null;
  height: number | null;
  bmi: number | null;
};

const hasRecordedMeasurement = (r: VitalsRow) =>
  r.blood_pressure_systolic != null ||
  r.blood_pressure_diastolic != null ||
  r.pulse_rate != null ||
  r.temperature != null ||
  r.oxygen_saturation != null ||
  r.respiratory_rate != null ||
  r.weight != null ||
  r.height != null ||
  r.bmi != null;

// Collects card requests for ~40ms and fetches them in batched queries, so a full calendar costs minimal requests.
let pending = new Map<string, ((hasVitals: boolean) => void)[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function loadVitalsStatus(appointmentId: string): Promise<boolean> {
  return new Promise((resolve) => {
    pending.set(appointmentId, [...(pending.get(appointmentId) || []), resolve]);
    if (timer) return;
    timer = setTimeout(async () => {
      const batch = pending;
      pending = new Map();
      timer = null;
      const ids = [...batch.keys()];
      const recorded = new Set<string>();
      for (let i = 0; i < ids.length; i += 80) {
        const chunk = ids.slice(i, i + 80);
        const idList = chunk.join(',');
        const { data } = await supabase
          .from('patient_vitals')
          .select(
            'appointment_id,token_id,blood_pressure_systolic,blood_pressure_diastolic,pulse_rate,temperature,oxygen_saturation,respiratory_rate,weight,height,bmi'
          )
          .or(`appointment_id.in.(${idList}),token_id.in.(${idList})`);
        for (const r of (data || []) as VitalsRow[]) {
          if (!hasRecordedMeasurement(r)) continue;
          if (r.appointment_id && chunk.includes(r.appointment_id)) recorded.add(r.appointment_id);
          if (r.token_id && chunk.includes(r.token_id)) recorded.add(r.token_id);
        }
      }
      batch.forEach((cbs, id) => cbs.forEach((cb) => cb(recorded.has(id))));
    }, 40);
  });
}

/** Small calendar chip indicating recorded vitals for an appointment. */
export function VitalsStatusBadge({ appointmentId }: { appointmentId: string }) {
  const { data: hasVitals } = useQuery({
    queryKey: ['vitals-status', appointmentId],
    queryFn: () => loadVitalsStatus(appointmentId),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  if (!hasVitals) return null;
  return (
    <span
      title="Vitals recorded"
      className="inline-flex items-center gap-0.5 rounded-full px-1.5 h-3.5 text-[8px] font-medium border shrink-0 bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30"
    >
      <HeartPulse className="h-2.5 w-2.5" /> Vitals
    </span>
  );
}
