import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { CareMessageSwitches } from '@/clinic-admin/components/care/CareMessageSwitches';

export function ClinicCareSettings({ clinicId }: { clinicId: string }) {
  const [followups, setFollowups] = useState(false), [feedback, setFeedback] = useState(false), [template, setTemplate] = useState('none'), [days, setDays] = useState(180);
  const load = useQuery({ queryKey: ['care-settings', clinicId], queryFn: async () => {
    const [settings, templates] = await Promise.all([
      supabase.from('clinic_care_settings').select('*').eq('clinic_id', clinicId).maybeSingle(),
      supabase.from('consent_templates').select('id,template_name').eq('clinic_id', clinicId).eq('is_active', true).is('procedure_id', null),
    ]);
    if (settings.error) throw settings.error;
    if (templates.error) throw templates.error;
    return { settings: settings.data, templates: templates.data || [] };
  } });
  useEffect(() => { if (load.data) { const s = load.data.settings; setFollowups(s?.followup_reminders ?? false); setFeedback(s?.procedure_feedback ?? false); setTemplate(s?.common_consent_template_id ?? 'none'); setDays(s?.common_consent_days ?? 180); } }, [load.data]);
  const save = useMutation({ mutationFn: async () => {
    const { error } = await supabase.rpc('save_clinic_care_settings', { p_clinic_id: clinicId, p_followups: followups, p_feedback: feedback, p_template: template === 'none' ? null : template, p_days: days });
    if (error) throw error;
  }, onSuccess: () => { toast.success('Care settings saved'); load.refetch(); }, onError: e => toast.error(e.message) });
  if (load.isLoading) return <p>Loading…</p>;
  if (load.error) return <div role="alert">{load.error.message}<Button variant="outline" onClick={() => load.refetch()}>Retry</Button></div>;
  return (
    <div className="rounded-xl border border-stone-200 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.02)] overflow-hidden">
      <div className="p-5 space-y-5">
        <h2 className="text-base font-semibold text-slate-900">Follow-ups, Feedback &amp; Common Consent</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-3">
            <Label htmlFor="care-followups" className="text-sm font-medium text-slate-800 cursor-pointer">
              WhatsApp follow-up reminder · 2 days before
            </Label>
            <Switch id="care-followups" checked={followups} onCheckedChange={setFollowups} className="shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 bg-[#FCFCFB] px-3.5 py-3">
            <Label htmlFor="care-feedback" className="text-sm font-medium text-slate-800 cursor-pointer">
              Feedback · 24 hours after the first procedure session
            </Label>
            <Switch id="care-feedback" checked={feedback} onCheckedChange={setFeedback} className="shrink-0" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Common consent template</Label>
            <Select value={template} onValueChange={setTemplate}>
              <SelectTrigger className="bg-white border-stone-200"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Disabled</SelectItem>
                {load.data?.templates.map(t => <SelectItem key={t.id} value={t.id}>{t.template_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="consent-days">Common consent validity (days)</Label>
            <Input
              id="consent-days"
              type="number"
              min={1}
              max={365}
              value={days}
              onChange={e => setDays(Number(e.target.value))}
              className="bg-white border-stone-200"
            />
          </div>
        </div>

        <div className="border-t border-stone-200 pt-4">
          <CareMessageSwitches clinicId={clinicId} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-[#FEFEFD] px-5 py-3.5">
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm" className="border-stone-200 bg-white">
            <Link to="/clinic-admin/consent-templates">Manage consent templates</Link>
          </Button>
          <Button asChild variant="outline" size="sm" className="border-stone-200 bg-white">
            <Link to="/clinic-admin/follow-ups">Follow-up calendar</Link>
          </Button>
        </div>
        <Button
          disabled={save.isPending || !Number.isInteger(days) || days < 1 || days > 365}
          onClick={() => save.mutate()}
          className="bg-slate-900 hover:bg-slate-800 text-white"
        >
          {save.isPending ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}