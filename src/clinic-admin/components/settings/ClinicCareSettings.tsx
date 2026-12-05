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
  return <div className="max-w-2xl space-y-6"><h2 className="text-lg font-semibold">Follow-ups, Feedback & Common Consent</h2>
    <div className="flex items-center justify-between gap-4 border-b pb-4"><Label htmlFor="care-followups">WhatsApp follow-up reminder · 2 days before</Label><Switch id="care-followups" checked={followups} onCheckedChange={setFollowups} /></div>
    <div className="flex items-center justify-between gap-4 border-b pb-4"><Label htmlFor="care-feedback">Feedback · 24 hours after the first procedure session</Label><Switch id="care-feedback" checked={feedback} onCheckedChange={setFeedback} /></div>
    <div className="space-y-2"><Label>Common consent template</Label><Select value={template} onValueChange={setTemplate}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Disabled</SelectItem>{load.data?.templates.map(t => <SelectItem key={t.id} value={t.id}>{t.template_name}</SelectItem>)}</SelectContent></Select></div>
    <div className="space-y-2"><Label htmlFor="consent-days">Common consent validity (days)</Label><Input id="consent-days" type="number" min={1} max={365} value={days} onChange={e => setDays(Number(e.target.value))} /></div>
    <div className="flex flex-wrap gap-3"><Button disabled={save.isPending || !Number.isInteger(days) || days < 1 || days > 365} onClick={() => save.mutate()}>Save settings</Button><Button asChild variant="outline"><Link to="/clinic-admin/consent-templates">Manage consent templates</Link></Button><Button asChild variant="outline"><Link to="/clinic-admin/follow-ups">Follow-up calendar</Link></Button></div>
    <div className="border-t pt-6"><CareMessageSwitches clinicId={clinicId} /></div>
  </div>;
}