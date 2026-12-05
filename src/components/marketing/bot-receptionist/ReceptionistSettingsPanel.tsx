import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { loadClinicDoctors } from '@/lib/clinicDoctors';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Cfg = Record<string, any>;

async function call(clinicId: string, receptionist?: Cfg) {
  const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { action: 'receptionist', clinic_id: clinicId, ...(receptionist ? { receptionist } : {}) } });
  if (error) { let m = error.message; if (error instanceof FunctionsHttpError) { try { m = JSON.parse(await error.context.text()).error || m; } catch { /* keep */ } } throw new Error(m); }
  if (data?.error) throw new Error(data.error);
  return data.receptionist as Cfg;
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <div><p className="text-sm font-medium">{label}</p>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={label} />
    </div>
  );
}

export function ReceptionistSettingsPanel({ clinicId }: { clinicId: string }) {
  const [c, setC] = useState<Cfg | null>(null);
  const [saving, setSaving] = useState(false);
  const { data: doctors = [] } = useQuery({ queryKey: ['clinic-doctors-bot', clinicId], queryFn: () => loadClinicDoctors(clinicId) });

  useEffect(() => { call(clinicId).then(setC).catch(e => toast.error(e.message)); }, [clinicId]);
  if (!c) return <div className="flex justify-center p-10"><Loader2 className="h-5 w-5 animate-spin" /></div>;

  const set = (k: string, v: unknown) => setC({ ...c, [k]: v });
  const setLink = (k: string, v: string) => setC({ ...c, links: { ...c.links, [k]: v } });
  const allowed: string[] = c.allowed_doctor_ids ?? [];
  const toggleDoc = (id: string) => set('allowed_doctor_ids', allowed.includes(id) ? allowed.filter(x => x !== id) : [...allowed, id]);

  const save = async () => {
    setSaving(true);
    try { setC(await call(clinicId, c)); toast.success('Receptionist settings saved — the bot uses them from the next message'); }
    catch (e: any) { toast.error(e.message); }
    setSaving(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="text-base">Conversation style</CardTitle><CardDescription>How the receptionist talks.</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Label>Reply length</Label>
            <Select value={c.reply_length} onValueChange={v => set('reply_length', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="short">Short (1–3 lines)</SelectItem><SelectItem value="normal">Normal</SelectItem><SelectItem value="detailed">Detailed</SelectItem></SelectContent>
            </Select>
            <Toggle label="Use emojis" checked={c.use_emojis} onChange={v => set('use_emojis', v)} />
            <Toggle label="Show numbered welcome menu" hint="Options are edited in Settings & welcome." checked={c.show_welcome_menu} onChange={v => set('show_welcome_menu', v)} />
          </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Booking</CardTitle><CardDescription>What the bot may book and how it offers times.</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Label>How to offer times</Label>
            <Select value={c.slot_mode} onValueChange={v => set('slot_mode', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="show_slots">Show open slots</SelectItem><SelectItem value="ask_preferred_time">Ask patient's preferred time (keeps calendar private)</SelectItem></SelectContent>
            </Select>
            {c.slot_mode === 'show_slots' && (<div><Label>Max slots shown</Label><Input type="number" min={1} max={12} value={c.max_slots_shown} onChange={e => set('max_slots_shown', Number(e.target.value))} /></div>)}
            <Toggle label="Ask the concern before booking" checked={c.collect_concern_before_booking} onChange={v => set('collect_concern_before_booking', v)} />
            <Toggle label="Bot can cancel appointments" hint="Off: request goes to reception." checked={c.allow_cancel} onChange={v => set('allow_cancel', v)} />
            <Toggle label="Bot can reschedule appointments" hint="Off: request goes to reception." checked={c.allow_reschedule} onChange={v => set('allow_reschedule', v)} />
            <Toggle label="Bot can register new patients" checked={c.allow_registration} onChange={v => set('allow_registration', v)} />
          </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Doctors offered on WhatsApp</CardTitle><CardDescription>Leave all unticked to offer every doctor.</CardDescription></CardHeader>
          <CardContent className="space-y-2 max-h-64 overflow-auto">
            {doctors.length === 0 && <p className="text-sm text-muted-foreground">No doctors found.</p>}
            {doctors.map(d => (
              <label key={d.user_id} className="flex items-center gap-2 text-sm">
                <Checkbox checked={allowed.includes(d.user_id)} onCheckedChange={() => toggleDoc(d.user_id)} />{d.full_name}
              </label>
            ))}
          </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Confirmation & links</CardTitle><CardDescription>Links must start with https://</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <Toggle label="Add map location to confirmations" checked={c.share_location_on_confirm} onChange={v => set('share_location_on_confirm', v)} />
            <Toggle label="Share links below after booking" hint="Off: shared only when asked." checked={c.share_links_on_confirm} onChange={v => set('share_links_on_confirm', v)} />
            <Toggle label="Include location and social links in welcome greeting" checked={c.share_links_on_welcome === true} onChange={v => set('share_links_on_welcome', v)} />
            {[['google_map', 'Google Maps location'], ['google_review', 'Google review link'], ['instagram', 'Instagram'], ['website', 'Website'], ['facebook', 'Facebook']].map(([k, l]) => (
              <div key={k}><Label>{l}</Label><Input placeholder="https://" value={c.links?.[k] ?? ''} onChange={e => setLink(k, e.target.value)} /></div>
            ))}
          </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Safety & hand-over</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Toggle label="Ask patients for photos" checked={c.photo_requests} onChange={v => set('photo_requests', v)} />
            <Toggle label="Send medical emergencies to staff" hint="Always on for patient safety." checked disabled onChange={() => {}} />
            <div><Label>Word that hands chat to a human</Label><Input placeholder="e.g. STAFF" value={c.human_handoff_keyword} onChange={e => set('human_handoff_keyword', e.target.value)} /></div>
            <div><Label>Message when clinic is closed</Label><Textarea rows={2} value={c.after_hours_message} onChange={e => set('after_hours_message', e.target.value)} /></div>
            <div><Label htmlFor="phone-greeting">WhatsApp Business phone greeting (exact text)</Label><Textarea id="phone-greeting" rows={3} maxLength={6000} value={c.phone_greeting_message ?? ''} onChange={e => set('phone_greeting_message', e.target.value)} /></div>
            <div><Label htmlFor="phone-away">WhatsApp Business phone away message (exact text)</Label><Textarea id="phone-away" rows={3} maxLength={6000} value={c.phone_away_message ?? ''} onChange={e => set('phone_away_message', e.target.value)} /></div>
          </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Extra clinic rules</CardTitle><CardDescription>Anything special for your clinic. Prices and diagnosis stay blocked.</CardDescription></CardHeader>
          <CardContent><Textarea rows={6} maxLength={1500} value={c.extra_rules} onChange={e => set('extra_rules', e.target.value)} /></CardContent></Card>
      </div>
      <div className="flex justify-end"><Button onClick={save} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save receptionist settings</Button></div>
    </div>
  );
}
