import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Prescription dropdown lists, managed per clinic in Masters → Pharmacy → Rx Dropdowns. */
export type RxOptionType = 'rx_dosage' | 'rx_frequency' | 'rx_timing' | 'rx_site' | 'rx_duration' | 'rx_proc_type' | 'rx_proc_frequency' | 'rx_proc_sessions' | 'rx_proc_instructions' | 'rx_instructions';

export interface RxOption { value: string; label: string }

export const RX_OPTION_TYPES: { type: RxOptionType; title: string; hint: string }[] = [
  { type: 'rx_dosage', title: 'Dosage', hint: 'e.g. 1 tablet, Thin layer' },
  { type: 'rx_frequency', title: 'Frequency', hint: 'Code + plain wording, e.g. 1-0-1 → Morning & Night' },
  { type: 'rx_timing', title: 'When', hint: 'e.g. After food, At bedtime' },
  { type: 'rx_site', title: 'Where', hint: 'e.g. On face, Scalp' },
  { type: 'rx_duration', title: 'Duration', hint: 'e.g. 7 days, 1 month' },
  { type: 'rx_instructions', title: 'Medicine instructions', hint: 'Common to all medicines, e.g. Apply sunscreen daily' },
  { type: 'rx_proc_type', title: 'Procedure type', hint: 'e.g. Therapeutic, Aesthetic' },
  { type: 'rx_proc_frequency', title: 'Procedure frequency', hint: 'e.g. Once every 2 weeks' },
  { type: 'rx_proc_sessions', title: 'Sessions', hint: 'e.g. 4, 6, 8' },
  { type: 'rx_proc_instructions', title: 'Procedure instructions', hint: 'e.g. Sun protection, Avoid water 24h' },
];

const s = (arr: string[]): RxOption[] => arr.map((v) => ({ value: v, label: v }));

export const RX_DEFAULTS: Record<RxOptionType, RxOption[]> = {
  rx_dosage: s(['1 tablet', '½ tablet', '2 tablets', '1 capsule', '5 ml', '10 ml', 'Thin layer', 'Pea-sized amount', '2 drops', '1 sachet']),
  rx_frequency: [
    { value: '1-0-0', label: 'Morning' }, { value: '0-0-1', label: 'Night' }, { value: '1-0-1', label: 'Morning & Night' },
    { value: '1-1-1', label: 'Three times a day' }, { value: '0-1-0', label: 'Afternoon' }, { value: '1-1-1-1', label: 'Four times a day' },
    { value: 'SOS', label: 'When needed' }, { value: 'Alternate days', label: 'Every other day (take 1 day, skip next day)' }, { value: 'Night (Alternate days)', label: 'Night · every other day' }, { value: 'Morning (Alternate days)', label: 'Morning · every other day' }, { value: 'Once a week', label: 'Once a week' },
  ],
  rx_timing: s(['After food', 'Before food', 'With food', 'Empty stomach', 'At bedtime', 'Morning', 'Night']),
  rx_site: s(['On face', 'Affected area', 'Scalp', 'Full body', 'Under eyes', 'Hands & feet', 'Oral']),
  rx_duration: s(['3 days', '5 days', '7 days', '10 days', '14 days', '1 month', '2 months', '3 months', 'Until next visit']),
  rx_instructions: s(['Take with a full glass of water', 'Apply sunscreen SPF 50+ every morning', 'Avoid contact with eyes and lips', 'Wash hands after applying', 'Stop and inform the doctor if irritation occurs']),
  rx_proc_type: s(['Therapeutic', 'Aesthetic', 'Diagnostic', 'Maintenance']),
  rx_proc_frequency: s(['Single session', 'Once a week', 'Once every 2 weeks', 'Once every 3 weeks', 'Once a month', 'Once every 6 weeks']),
  rx_proc_sessions: s(['1', '2', '3', '4', '6', '8', '10', '12']),
  rx_proc_instructions: s([
    'Post-procedure sun protection (SPF 50+)',
    'Avoid direct sunlight for 48 hours',
    'Avoid water contact on area for 24 hours',
    'Apply soothing moisturizer / gel',
    'Do not scratch, rub, or peel',
    'Cold compress if swelling or redness occurs',
    'Avoid makeup or harsh skincare for 24 hours',
    'Follow prescribed post-care regimen',
    'Review / follow-up after 2 weeks',
  ]),
};

/** Clinic list if the clinic has set one up for that type, otherwise the built-in defaults. */
export function mergeRxOptions(rows: { lookup_type: string; value_code: string; value_label: string }[]) {
  const out = { ...RX_DEFAULTS };
  for (const { type } of RX_OPTION_TYPES) {
    const mine = rows.filter((r) => r.lookup_type === type);
    if (mine.length) out[type] = mine.map((r) => ({ value: r.value_code, label: r.value_label || r.value_code }));
  }
  return out;
}

export function useRxOptions(clinicId?: string | null) {
  const q = useQuery({
    queryKey: ['rx-options', clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from('lookup_values')
        .select('lookup_type, value_code, value_label, display_order')
        .eq('clinic_id', clinicId)
        .in('lookup_type', RX_OPTION_TYPES.map((t) => t.type))
        .eq('is_active', true)
        .order('display_order');
      if (error) throw error;
      return data || [];
    },
  });
  return mergeRxOptions(q.data || []);
}
