import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { intakeSettings, INTAKE_SETTING_KEYS } from '@/lib/supabase-shared/intake-settings';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { invalidateClinicState } from '@/lib/clinicStateInvalidation';

const labels = ['Send intake form on WhatsApp after booking', 'Create AI intake summary in DermaSheet', 'Require patient signature on intake form', 'Send completed intake summary to patient on WhatsApp', 'Send profile completion link on WhatsApp after booking (patient fills missing details)'];
export function IntakeAutomationSettings({ clinicId, group = 'all' }: { clinicId: string | null; group?: 'all' | 'intake' | 'profile' }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['clinic-intake-settings', clinicId], enabled: !!clinicId,
    queryFn: async () => {
      if (!clinicId) return intakeSettings(null);
      const { data, error } = await supabase.from('clinics').select('settings').eq('id', clinicId).single();
      if (error) throw error;
      return intakeSettings(data.settings);
    },
  });
  const mutation = useMutation({
    mutationFn: async ({ key, enabled }: { key: typeof INTAKE_SETTING_KEYS[number]; enabled: boolean }) => {
      if (!clinicId) throw new Error('Clinic unavailable');
      const { error } = await supabase.rpc('set_clinic_intake_settings', { p_clinic_id: clinicId, p_settings: { [key]: enabled } });
      if (error) throw error;
    },
    onSuccess: () => {
      void query.refetch();
      void invalidateClinicState(queryClient, clinicId);
      toast.success('Intake setting saved');
    },
    onError: (error: Error) => toast.error(error.message),
  });
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-900">
          {group === 'profile' ? 'Complete patient details' : 'Intake preferences'}
        </h2>
        <span className="text-xs text-stone-600">Auto-saves on toggle</span>
      </div>
      {query.isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {query.isError && <p role="alert" className="text-destructive">Intake settings could not be loaded.</p>}
      <div className="space-y-2.5">
        {INTAKE_SETTING_KEYS.map((key, i) => (group === 'all' || (group === 'profile' ? key === 'profile_completion_whatsapp_enabled' : key !== 'profile_completion_whatsapp_enabled')) && (
          <div
            key={key}
            className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-2.5"
          >
            <Label htmlFor={key} className="text-sm font-medium text-slate-800 cursor-pointer">
              {labels[i]}
            </Label>
            <Switch
              id={key}
              className="shrink-0"
              checked={query.data?.[key] ?? false}
              disabled={!query.data || mutation.isPending || query.isFetching}
              onCheckedChange={enabled => mutation.mutate({ key, enabled })}
            />
          </div>
        ))}
      </div>
    </section>
  );
}