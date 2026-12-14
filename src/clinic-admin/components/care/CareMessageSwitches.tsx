import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

const db = supabase as any;
const ITEMS = [
  ['pre_care_enabled', 'Send pre-care messages before procedure visits'],
  ['post_care_enabled', 'Send post-care messages after procedures'],
  ['ai_care_fallback', 'Let AI write and send messages when a procedure has none'],
] as const;

/** Clinic-wide switches for procedure pre/post-care WhatsApp messages. */
export function CareMessageSwitches({ clinicId }: { clinicId: string }) {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ['care-message-switches', clinicId],
    queryFn: async () => (await db.from('clinic_care_settings').select('pre_care_enabled,post_care_enabled,ai_care_fallback,care_send_hour').eq('clinic_id', clinicId).maybeSingle()).data,
  });
  const s = { pre_care_enabled: true, post_care_enabled: true, ai_care_fallback: true, care_send_hour: 10, ...(data ?? {}) };
  const save = async (patch: Record<string, unknown>) => {
    const { error } = await db.from('clinic_care_settings').upsert({ clinic_id: clinicId, ...patch }, { onConflict: 'clinic_id' });
    if (error) toast.error(error.message); else { toast.success('Saved'); qc.invalidateQueries({ queryKey: ['care-message-switches', clinicId] }); }
  };
  return (
    <div className="space-y-3">
      <h3 className="text-heading-sm text-slate-900">Pre &amp; post care WhatsApp messages</h3>
      <p className="text-body-xs text-stone-600">Messages for each procedure are set in Treatment Hub → procedure → Pre &amp; Post Care. These switches apply to all procedures.</p>
      {ITEMS.map(([k, label]) => (
        <label key={k} className="flex items-center justify-between gap-4 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5 text-body-sm cursor-pointer">{label}
          <Switch checked={!!s[k]} onCheckedChange={(v) => save({ [k]: v })} className="shrink-0" /></label>
      ))}
      <label className="flex items-center justify-between gap-4 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5 text-body-sm">Send time (hour of day, 0–23)
        <Input key={s.care_send_hour} type="number" min={0} max={23} className="h-9 w-20 bg-white border-stone-200" defaultValue={s.care_send_hour}
          onBlur={(e) => { const v = Math.max(0, Math.min(23, Math.round(Number(e.target.value)))); if (Number.isFinite(v) && v !== s.care_send_hour) save({ care_send_hour: v }); }} />
      </label>
    </div>
  );
}
