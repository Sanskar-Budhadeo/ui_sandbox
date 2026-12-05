import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Save, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export const WA_LANGUAGES = [
  ['en', 'English'], ['hi', 'Hindi'], ['mr', 'Marathi'], ['gu', 'Gujarati'], ['ta', 'Tamil'],
  ['te', 'Telugu'], ['kn', 'Kannada'], ['bn', 'Bengali'], ['ml', 'Malayalam'], ['pa', 'Punjabi'],
] as const;

export const WA_TEMPLATE_KEYS: { key: string; label: string; vars: string[] }[] = [
  { key: 'appointment_confirmation', label: 'Booking confirmation', vars: ['patient_name', 'clinic_name', 'appointment_time'] },
  { key: 'appointment_reminder', label: 'Appointment reminder', vars: ['patient_name', 'clinic_name', 'appointment_time'] },
  { key: 'lab_ready', label: 'Lab report ready', vars: ['patient_name', 'clinic_name', 'test_name'] },
  { key: 'welcome', label: 'Bot welcome', vars: ['clinic_name'] },
];

type Row = { id: string; clinic_id: string | null; template_key: string; language: string; label: string; body: string; is_active: boolean };

/** clinicId = null edits platform defaults (Super Admin); otherwise edits clinic overrides on top of defaults. */
export function WhatsAppTemplatesEditor({ clinicId }: { clinicId: string | null }) {
  const qc = useQueryClient();
  const [lang, setLang] = useState('en');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState('');
  const qk = ['wa-templates', clinicId];

  const { data: rows = [], isLoading } = useQuery({
    queryKey: qk,
    queryFn: async () => {
      let q = (supabase as any).from('whatsapp_message_templates').select('*');
      q = clinicId ? q.or(`clinic_id.is.null,clinic_id.eq.${clinicId}`) : q.is('clinic_id', null);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });

  const keys = useMemo(() => {
    const extra = rows.map(r => r.template_key).filter(k => !WA_TEMPLATE_KEYS.some(t => t.key === k));
    return [...WA_TEMPLATE_KEYS, ...[...new Set(extra)].map(k => ({ key: k, label: k.replace(/_/g, ' '), vars: ['patient_name', 'clinic_name'] }))];
  }, [rows]);

  const save = useMutation({
    mutationFn: async ({ key, label, body }: { key: string; label: string; body: string }) => {
      const own = rows.find(r => r.clinic_id === clinicId && r.template_key === key && r.language === lang);
      const { data: u } = await supabase.auth.getUser();
      const t = (supabase as any).from('whatsapp_message_templates');
      const { error } = own
        ? await t.update({ body, updated_by: u.user?.id }).eq('id', own.id)
        : await t.insert({ clinic_id: clinicId, template_key: key, language: lang, label, body, updated_by: u.user?.id });
      if (error) throw error;
    },
    onSuccess: (_, v) => { toast.success('Template saved'); setDrafts(d => { const n = { ...d }; delete n[v.key]; return n; }); qc.invalidateQueries({ queryKey: qk }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const reset = useMutation({
    mutationFn: async (id: string) => { const { error } = await (supabase as any).from('whatsapp_message_templates').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => { toast.success('Restored default'); qc.invalidateQueries({ queryKey: qk }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card className="rounded-2xl">
      <CardHeader>
        <CardTitle>{clinicId ? 'WhatsApp message templates' : 'Default WhatsApp templates (all clinics)'}</CardTitle>
        <CardDescription>
          {clinicId
            ? 'One place for every automatic WhatsApp message. Defaults are shown; edit any one to use your clinic’s own wording. Use {{variables}} as shown.'
            : 'These defaults are used by every clinic that has not customised a message.'}
        </CardDescription>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Label>Language</Label>
          <Select value={lang} onValueChange={setLang}>
            <SelectTrigger className="h-10 w-40"><SelectValue /></SelectTrigger>
            <SelectContent>{WA_LANGUAGES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
          </Select>
          {!clinicId && (
            <div className="flex items-center gap-2">
              <Input className="h-10 w-56" placeholder="new_template_key" value={newKey} onChange={e => setNewKey(e.target.value.toLowerCase().replace(/[^a-z_]/g, ''))} />
              <Button variant="outline" disabled={newKey.length < 3} onClick={() => { save.mutate({ key: newKey, label: newKey.replace(/_/g, ' '), body: 'Hello {{patient_name}}, ' }); setNewKey(''); }}><Plus className="mr-1 h-4 w-4" />Add template</Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {keys.map(t => {
          const own = clinicId ? rows.find(r => r.clinic_id === clinicId && r.template_key === t.key && r.language === lang) : undefined;
          const def = rows.find(r => r.clinic_id === null && r.template_key === t.key && r.language === lang)
            ?? rows.find(r => r.clinic_id === null && r.template_key === t.key && r.language === 'en');
          const current = clinicId ? (own?.body ?? def?.body ?? '') : (rows.find(r => r.clinic_id === null && r.template_key === t.key && r.language === lang)?.body ?? '');
          const value = drafts[t.key] ?? current;
          return (
            <div key={t.key} className="rounded-xl border border-border p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{t.label}</p>
                  {clinicId && <Badge variant={own ? 'default' : 'secondary'}>{own ? 'Customised' : 'Default'}</Badge>}
                  {!clinicId && !current && <Badge variant="outline">Not set — English used</Badge>}
                </div>
                <div className="flex gap-2">
                  {own && <Button size="sm" variant="ghost" onClick={() => reset.mutate(own.id)}><RotateCcw className="mr-1 h-4 w-4" />Use default</Button>}
                  <Button size="sm" disabled={!value.trim() || value === current || save.isPending} onClick={() => save.mutate({ key: t.key, label: t.label, body: value })}><Save className="mr-1 h-4 w-4" />Save</Button>
                </div>
              </div>
              <Textarea value={value} onChange={e => setDrafts(d => ({ ...d, [t.key]: e.target.value }))} className="min-h-[80px]" />
              <p className="text-xs text-muted-foreground">Variables: {t.vars.map(v => `{{${v}}}`).join(' · ')}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
